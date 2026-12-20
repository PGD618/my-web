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

const PUBLIC_MEMOS_TIMEOUT_MS = 4000
const MAX_PUBLIC_MEMOS = 20
const MAX_IMAGES_PER_MEMO = 12
const TAG_RE = /(?:^|[\s\u3000])#([^\s#.,!?;:，。！？；：()（）[\]【】]{1,32})/g
const ATTACHMENT_NAME_RE = /^(?:attachments|resources)\/[A-Za-z0-9_-]+$/
const RELATIVE_MEMOS_FILE_RE =
  /^\/(?:file|o\/r)\/(?:attachments|resources)\/[A-Za-z0-9_-]+(?:\/[^?#\s]+)?$/
const RASTER_IMAGE_EXT_RE = /\.(?:jpe?g|png|webp|gif|avif|bmp|heic|heif)$/i
const MARKDOWN_IMAGE_RE = /!\[([^\]\n]*)\]\(([^\s()]+(?:\([^\s()]*\)[^\s()]*)*)(?:\s+"[^"\n]*")?\)/g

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

function sanitizeImageUrl(raw: string | undefined, baseUrl: string): string | null {
  const trimmed = raw?.trim()
  if (!trimmed || /[\u0000-\u001f\u007f]/.test(trimmed)) return null

  // 兼容 Memos 相对附件路径（如 /file/attachments/{uid}/{filename}）
  if (trimmed.startsWith('/')) {
    if (trimmed.startsWith('//') || trimmed.includes('\\') || trimmed.includes('..')) {
      return null
    }
    const [pathname] = trimmed.split('?')
    if (!RELATIVE_MEMOS_FILE_RE.test(pathname)) {
      return null
    }
    try {
      const resolved = new URL(trimmed, `${baseUrl}/`)
      const baseOrigin = new URL(baseUrl).origin
      if (resolved.origin !== baseOrigin) return null
      if (!RELATIVE_MEMOS_FILE_RE.test(resolved.pathname)) return null

      // 解码并校验规范化后的路径，拦截 %2e%2e / %2f / %5c 等编码形式路径穿越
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

      return resolved.toString()
    } catch {
      return null
    }
  }

  try {
    const parsed = new URL(trimmed)
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return null
    }
    return parsed.toString()
  } catch {
    return null
  }
}

function isSafeImageMime(rawType: unknown): boolean {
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

function appendThumbnailParam(url: string): string {
  try {
    const parsed = new URL(url)
    parsed.searchParams.set('thumbnail', 'true')
    return parsed.toString()
  } catch {
    return url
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

    let url: string | null = null
    let thumbnailUrl: string | null = null

    if (externalLink) {
      url = sanitizeImageUrl(externalLink, baseUrl)
      thumbnailUrl = url
    } else if (typeof att.name === 'string' && ATTACHMENT_NAME_RE.test(att.name.trim())) {
      const resourceName = att.name.trim()
      const filePath = filename
        ? `/file/${resourceName}/${encodeURIComponent(filename)}`
        : `/file/${resourceName}`
      url = sanitizeImageUrl(filePath, baseUrl)
      thumbnailUrl = url ? appendThumbnailParam(url) : null
    }

    if (!url || seenUrls.has(url)) continue
    seenUrls.add(url)

    const id =
      typeof att.name === 'string' && att.name.trim()
        ? att.name.trim()
        : `${memoId}-img-${i}`

    images.push({
      id,
      url,
      thumbnailUrl: thumbnailUrl ?? url,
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

  const replaced = content.replace(MARKDOWN_IMAGE_RE, (fullMatch, rawAlt: string, rawUrl: string) => {
    const url = sanitizeImageUrl(rawUrl, baseUrl)
    if (!url) {
      // 非法协议或路径（如 javascript: / data: / 路径穿越）：剔除图片语法避免误渲染
      return ''
    }

    if (!seenUrls.has(url) && images.length < MAX_IMAGES_PER_MEMO) {
      seenUrls.add(url)
      const isSameOriginMemosFile = url.startsWith(`${baseUrl}/file/`)
      images.push({
        id: `${memoId}-md-img-${mdImgIndex++}`,
        url,
        thumbnailUrl: isSameOriginMemosFile ? appendThumbnailParam(url) : url,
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

function resolvePublicMemosBaseUrl(env: Record<string, string | undefined>): string | null {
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
