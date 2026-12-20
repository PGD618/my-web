// 仅在服务端运行：拉取公开的 Memos 随记，绝不携带任何认证令牌或暴露私有笔记。

export interface PublicMemoItem {
  id: string
  content: string
  createTime: string | null
  updateTime: string | null
  tags: string[]
}

export interface PublicMemosFeed {
  configured: boolean
  items: PublicMemoItem[]
}

const PUBLIC_MEMOS_TIMEOUT_MS = 4000
const MAX_PUBLIC_MEMOS = 20
const TAG_RE = /(?:^|[\s\u3000])#([^\s#.,!?;:，。！？；：()（）[\]【】]{1,32})/g

function sanitizeHttpUrl(raw: string | undefined): string | null {
  const trimmed = raw?.trim()
  if (!trimmed) return null
  try {
    const parsed = new URL(trimmed)
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return null
    }
    return parsed.toString().replace(/\/$/, '')
  } catch {
    return null
  }
}

function extractInlineTags(content: string): string[] {
  const tags: string[] = []
  const seen = new Set<string>()
  for (const match of content.matchAll(TAG_RE)) {
    const tag = match[1]?.trim()
    if (tag && !seen.has(tag)) {
      seen.add(tag)
      tags.push(tag)
    }
  }
  return tags
}

function resolvePublicMemosBaseUrl(env: Record<string, string | undefined>): string | null {
  const explicit = sanitizeHttpUrl(env.PUBLIC_MEMOS_URL)
  if (explicit) return explicit
  if (env.PUBLIC_MEMOS_ENABLED === 'true') {
    return sanitizeHttpUrl(env.PRIVATE_MEMOS_URL)
  }
  return null
}

function normalizePublicMemo(raw: unknown, fallbackIndex: number): PublicMemoItem | null {
  if (!raw || typeof raw !== 'object') return null
  const obj = raw as Record<string, unknown>

  // 防御性白名单：即使上游忽略了 filter 参数，服务端也强制仅放行 visibility === 'PUBLIC'
  const visibility = typeof obj.visibility === 'string' ? obj.visibility.trim().toUpperCase() : ''
  if (visibility !== 'PUBLIC') return null

  const content = typeof obj.content === 'string' ? obj.content.trim() : ''
  if (!content) return null

  const rawId =
    typeof obj.name === 'string' && obj.name.trim()
      ? obj.name.trim()
      : typeof obj.uid === 'string' && obj.uid.trim()
        ? obj.uid.trim()
        : typeof obj.id === 'string' || typeof obj.id === 'number'
          ? String(obj.id)
          : `public-memo-${fallbackIndex}`

  const createTime =
    typeof obj.createTime === 'string' && obj.createTime.trim()
      ? obj.createTime.trim()
      : typeof obj.displayTime === 'string' && obj.displayTime.trim()
        ? obj.displayTime.trim()
        : null

  const updateTime =
    typeof obj.updateTime === 'string' && obj.updateTime.trim()
      ? obj.updateTime.trim()
      : null

  const rawTags = Array.isArray(obj.tags)
    ? obj.tags
        .filter((t): t is string => typeof t === 'string')
        .map(t => t.trim().replace(/^#/, ''))
        .filter(Boolean)
    : []

  const tags = rawTags.length > 0 ? Array.from(new Set(rawTags)) : extractInlineTags(content)

  return {
    id: rawId,
    content,
    createTime,
    updateTime,
    tags,
  }
}

export async function getPublicMemos(
  env: Record<string, string | undefined> = process.env,
  fetchImpl: typeof fetch = fetch
): Promise<PublicMemosFeed> {
  const baseUrl = resolvePublicMemosBaseUrl(env)
  if (!baseUrl) {
    return { configured: false, items: [] }
  }

  const endpoint = `${baseUrl}/api/memos?pageSize=${MAX_PUBLIC_MEMOS}&filter=visibility+%3D%3D+%22PUBLIC%22`

  try {
    // 严格匿名只读请求：绝不附带 Authorization / Cookie 等任何凭证头
    const res = await fetchImpl(endpoint, {
      method: 'GET',
      headers: { Accept: 'application/json' },
      signal: AbortSignal.timeout(PUBLIC_MEMOS_TIMEOUT_MS),
    })

    if (!res.ok) {
      return { configured: false, items: [] }
    }

    const payload = (await res.json()) as unknown
    const rawList: unknown[] = Array.isArray(payload)
      ? payload
      : payload && typeof payload === 'object'
        ? Array.isArray((payload as { memos?: unknown }).memos)
          ? ((payload as { memos: unknown[] }).memos)
          : Array.isArray((payload as { items?: unknown }).items)
            ? ((payload as { items: unknown[] }).items)
            : []
        : []

    const items: PublicMemoItem[] = []
    for (let i = 0; i < rawList.length && items.length < MAX_PUBLIC_MEMOS; i++) {
      const normalized = normalizePublicMemo(rawList[i], i)
      if (normalized) {
        items.push(normalized)
      }
    }

    return { configured: true, items }
  } catch {
    return { configured: false, items: [] }
  }
}
