// 仅在服务端运行：拉取公开的 Memos 随记，绝不携带任何认证令牌或暴露私有笔记。

export interface PublicMemoImage {
  id: string
  /** 原图地址（仅限安全的 http/https 链接） */
  url: string
  /** 缩略图地址（Memos 附件支持 ?thumbnail=true，外链与原图相同） */
  thumbnailUrl: string
  /** 用于 alt 与预览标题的图片说明 */
  alt: string
}

export interface PublicMemoItem {
  id: string
  content: string
  createTime: string | null
  updateTime: string | null
  tags: string[]
  /** 仅保存公开地名描述（location.placeholder），绝不透出高精度经纬度 */
  location: string | null
  images: PublicMemoImage[]
}

export interface PublicMemosFeed {
  configured: boolean
  items: PublicMemoItem[]
}

export const NOTES_MEDIA_PROXY_PREFIX = '/api/notes/media'

const PUBLIC_MEMOS_TIMEOUT_MS = 4000
const MAX_PUBLIC_MEMOS = 20
const MAX_IMAGES_PER_MEMO = 12
const TAG_RE = /(?:^|[\s\u3000])#([^\s#.,!?;:，。！？；：()（）[\]【】]{1,32})/g
const ATTACHMENT_NAME_RE = /^(?:attachments|resources)\/[A-Za-z0-9_-]+$/
const RELATIVE_MEMOS_FILE_RE =
  /^\/(?:file|o\/r)\/(?:attachments|resources)\/[A-Za-z0-9_-]+(?:\/[^?#\s]+)?$/
const RASTER_IMAGE_EXT_RE = /\.(?:jpe?g|png|webp|gif|avif|bmp|heic|heif)$/i
const SVG_EXT_RE = /\.svgz?$/i
const MARKDOWN_IMAGE_RE = /!\[([^\]\n]*)\]\(([^\s()]+(?:\([^\s()]*\)[^\s()]*)*)(?:\s+"[^"\n]*")?\)/g

function sanitizeHttpUrl(raw: string | undefined): string | null {
  const trimmed = raw?.trim()
  if (!trimmed) return null
  try {
    const parsed = new URL(trimmed)
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return null
    }
    if (parsed.username || parsed.password) {
      return null
    }
    return `${parsed.origin}${parsed.pathname}`.replace(/\/$/, '')
  } catch {
    return null
  }
}

function isPrivatePgdreamSubdomain(hostname: string): boolean {
  const lower = hostname.toLowerCase()
  return lower.endsWith('.pgdream.cn') && lower !== 'www.pgdream.cn'
}

/**
 * 校验并规范化 Memos 相对附件路径（如 `/file/attachments/{uid}/{filename}`），
 * 阻断控制字符、反斜杠、`.`/`..` 及编码路径穿越（%2e%2e / %2f / %5c）。
 */
export function sanitizeRelativeMemosFilePath(raw: string | undefined): string | null {
  const trimmed = raw?.trim()
  if (!trimmed || /[\u0000-\u001f\u007f]/.test(trimmed)) return null
  if (!trimmed.startsWith('/') || trimmed.startsWith('//') || trimmed.includes('\\') || trimmed.includes('..')) {
    return null
  }
  const [pathname] = trimmed.split(/[?#]/)
  if (!RELATIVE_MEMOS_FILE_RE.test(pathname)) {
    return null
  }
  try {
    const resolved = new URL(pathname, 'https://memos.invalid/')
    if (resolved.origin !== 'https://memos.invalid') return null
    if (!RELATIVE_MEMOS_FILE_RE.test(resolved.pathname)) return null

    const decodedPathname = decodeURIComponent(resolved.pathname)
    if (
      /[\u0000-\u001f\u007f]/.test(decodedPathname) ||
      decodedPathname.includes('\\') ||
      decodedPathname.includes('..') ||
      !/^\/(?:file|o\/r)\/(?:attachments|resources)\/[A-Za-z0-9_-]+(?:\/|$)/.test(decodedPathname)
    ) {
      return null
    }
    const decodedSegments = decodedPathname.split('/').filter(Boolean)
    if (decodedSegments.some(seg => seg === '.' || seg === '..')) {
      return null
    }
    return resolved.pathname
  } catch {
    return null
  }
}

function buildNotesMediaProxyUrl(relativePath: string, options?: { thumbnail?: boolean }): string {
  const base = `${NOTES_MEDIA_PROXY_PREFIX}${relativePath}`
  return options?.thumbnail ? `${base}?thumbnail=true` : base
}

interface ResolvedImageUrl {
  url: string
  thumbnailUrl: string
}

/**
 * 规范化随记图片地址：
 * - 凡指向 Memos 源站的相对附件路径或同源附件绝对链接，一律重写为站内同源只读代理 `/api/notes/media/...`，
 *   确保启用 `PUBLIC_MEMOS_ENABLED=true` 复用 `PRIVATE_MEMOS_URL` 时绝不向公开页面泄露私有源站域名；
 * - 外部图床链接（如 COS/CDN）仅放行合法 http/https 且拒绝内嵌凭据、SVG 及非 www 的 pgdream.cn 私有子域。
 */
function resolvePublicImageUrl(raw: string | undefined, baseUrl: string): ResolvedImageUrl | null {
  const trimmed = raw?.trim()
  if (!trimmed || /[\u0000-\u001f\u007f]/.test(trimmed)) return null

  if (trimmed.startsWith('/')) {
    const safePath = sanitizeRelativeMemosFilePath(trimmed)
    if (!safePath) return null
    return {
      url: buildNotesMediaProxyUrl(safePath),
      thumbnailUrl: buildNotesMediaProxyUrl(safePath, { thumbnail: true }),
    }
  }

  try {
    const parsed = new URL(trimmed)
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return null
    }
    if (parsed.username || parsed.password) {
      return null
    }

    const baseOrigin = new URL(baseUrl).origin
    if (parsed.origin === baseOrigin) {
      const safePath = sanitizeRelativeMemosFilePath(parsed.pathname)
      if (!safePath) return null
      return {
        url: buildNotesMediaProxyUrl(safePath),
        thumbnailUrl: buildNotesMediaProxyUrl(safePath, { thumbnail: true }),
      }
    }

    if (isPrivatePgdreamSubdomain(parsed.hostname)) {
      return null
    }
    if (SVG_EXT_RE.test(parsed.pathname)) {
      return null
    }

    const externalUrl = parsed.toString()
    return { url: externalUrl, thumbnailUrl: externalUrl }
  } catch {
    return null
  }
}

export function isSafeImageMime(rawType: unknown): boolean {
  if (typeof rawType !== 'string') return false
  const normalized = rawType.trim().toLowerCase().split(';')[0]?.trim() ?? ''
  return normalized.startsWith('image/') && normalized !== 'image/svg+xml'
}

function hasRasterImageExtension(raw: string): boolean {
  const withoutQuery = raw.split('?')[0]?.split('#')[0] ?? ''
  return RASTER_IMAGE_EXT_RE.test(withoutQuery)
}

function sanitizeFilename(raw: unknown): string | null {
  if (typeof raw !== 'string') return null
  const trimmed = raw.trim()
  if (!trimmed) return null
  const segments = trimmed.split(/[/\\]/).filter(Boolean)
  const basename = segments[segments.length - 1]?.trim() ?? ''
  if (!basename || basename === '.' || basename === '..') return null
  return basename.slice(0, 180)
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

function extractLocationPlaceholder(rawLocation: unknown): string | null {
  if (!rawLocation || typeof rawLocation !== 'object') return null
  const placeholder = (rawLocation as Record<string, unknown>).placeholder
  if (typeof placeholder !== 'string') return null
  const trimmed = placeholder.trim()
  return trimmed ? trimmed.slice(0, 200) : null
}

function extractAttachmentImages(
  obj: Record<string, unknown>,
  baseUrl: string,
  memoId: string
): PublicMemoImage[] {
  const rawList =
    Array.isArray(obj.attachments) && obj.attachments.length > 0
      ? obj.attachments
      : Array.isArray(obj.resources)
        ? obj.resources
        : []

  const images: PublicMemoImage[] = []
  const seenUrls = new Set<string>()

  for (let i = 0; i < rawList.length && images.length < MAX_IMAGES_PER_MEMO; i++) {
    const entry = rawList[i]
    if (!entry || typeof entry !== 'object') continue
    const att = entry as Record<string, unknown>

    const filename = sanitizeFilename(att.filename)
    const externalLink = typeof att.externalLink === 'string' ? att.externalLink.trim() : ''
    const hasMime = typeof att.type === 'string' && att.type.trim().length > 0
    const isImage = hasMime
      ? isSafeImageMime(att.type)
      : Boolean((filename && hasRasterImageExtension(filename)) || (externalLink && hasRasterImageExtension(externalLink)))

    if (!isImage) continue

    let resolved: ResolvedImageUrl | null = null

    if (externalLink) {
      resolved = resolvePublicImageUrl(externalLink, baseUrl)
    } else if (typeof att.name === 'string' && ATTACHMENT_NAME_RE.test(att.name.trim())) {
      const resourceName = att.name.trim()
      const filePath = filename
        ? `/file/${resourceName}/${encodeURIComponent(filename)}`
        : `/file/${resourceName}`
      resolved = resolvePublicImageUrl(filePath, baseUrl)
    }

    if (!resolved || seenUrls.has(resolved.url)) continue
    seenUrls.add(resolved.url)

    const id =
      typeof att.name === 'string' && att.name.trim()
        ? att.name.trim()
        : `${memoId}-img-${i}`

    images.push({
      id,
      url: resolved.url,
      thumbnailUrl: resolved.thumbnailUrl,
      alt: filename ?? `随记配图 ${images.length + 1}`,
    })
  }

  return images
}

function extractMarkdownImages(
  content: string,
  baseUrl: string,
  memoId: string,
  existingImages: PublicMemoImage[]
): { cleanedContent: string; images: PublicMemoImage[] } {
  const images = [...existingImages]
  const seenUrls = new Set(existingImages.map(img => img.url))
  let mdImgIndex = 0

  const replaced = content.replace(MARKDOWN_IMAGE_RE, (_fullMatch, rawAlt: string, rawUrl: string) => {
    const resolved = resolvePublicImageUrl(rawUrl, baseUrl)
    if (!resolved) {
      // 非法协议、SVG 或路径穿越：剔除图片语法避免误渲染
      return ''
    }

    if (!seenUrls.has(resolved.url) && images.length < MAX_IMAGES_PER_MEMO) {
      seenUrls.add(resolved.url)
      images.push({
        id: `${memoId}-md-img-${mdImgIndex++}`,
        url: resolved.url,
        thumbnailUrl: resolved.thumbnailUrl,
        alt: rawAlt.trim() || `随记配图 ${images.length + 1}`,
      })
    }

    // 统一交由图片画廊组件渲染，避免正文里残留原始 ![alt](url)
    return ''
  })

  // 折叠因移除纯图片行产生的多余空行
  const cleanedContent = replaced
    .replace(/\n{3,}/g, '\n\n')
    .trim()

  return { cleanedContent, images }
}

export function resolvePublicMemosBaseUrl(
  env: Record<string, string | undefined> = process.env
): string | null {
  const explicit = sanitizeHttpUrl(env.PUBLIC_MEMOS_URL)
  if (explicit) return explicit
  if (env.PUBLIC_MEMOS_ENABLED === 'true') {
    return sanitizeHttpUrl(env.PRIVATE_MEMOS_URL)
  }
  return null
}

function normalizePublicMemo(
  raw: unknown,
  fallbackIndex: number,
  baseUrl: string
): PublicMemoItem | null {
  if (!raw || typeof raw !== 'object') return null
  const obj = raw as Record<string, unknown>

  // 防御性白名单：即使上游忽略了 filter 参数，服务端也强制仅放行 visibility === 'PUBLIC'
  const visibility = typeof obj.visibility === 'string' ? obj.visibility.trim().toUpperCase() : ''
  if (visibility !== 'PUBLIC') return null

  // 跳过评论类型 Memo（Memos 26.x 中评论本身也是 Memo，带 parent 字段）
  if (typeof obj.parent === 'string' && obj.parent.trim()) return null

  const rawId =
    typeof obj.name === 'string' && obj.name.trim()
      ? obj.name.trim()
      : typeof obj.uid === 'string' && obj.uid.trim()
        ? obj.uid.trim()
        : typeof obj.id === 'string' || typeof obj.id === 'number'
          ? String(obj.id)
          : `public-memo-${fallbackIndex}`

  const rawContent = typeof obj.content === 'string' ? obj.content.trim() : ''
  const attachmentImages = extractAttachmentImages(obj, baseUrl, rawId)
  const { cleanedContent, images } = extractMarkdownImages(
    rawContent,
    baseUrl,
    rawId,
    attachmentImages
  )

  if (!cleanedContent && images.length === 0) return null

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

  const tags =
    rawTags.length > 0 ? Array.from(new Set(rawTags)) : extractInlineTags(cleanedContent)

  const location = extractLocationPlaceholder(obj.location)

  return {
    id: rawId,
    content: cleanedContent,
    createTime,
    updateTime,
    tags,
    location,
    images,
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
    // 严格匿名只读请求：绝不附带 Authorization / Cookie 等任何凭证头，且禁止跟随重定向
    const res = await fetchImpl(endpoint, {
      method: 'GET',
      headers: { Accept: 'application/json' },
      cache: 'no-store',
      redirect: 'manual',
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
      const normalized = normalizePublicMemo(rawList[i], i, baseUrl)
      if (normalized) {
        items.push(normalized)
      }
    }

    return { configured: true, items }
  } catch {
    return { configured: false, items: [] }
  }
}
