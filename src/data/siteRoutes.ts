import { getProjectById } from '@/data/projects'

export type PublicRoutePath =
  | '/'
  | '/projects'
  | '/notes'
  | '/experience'
  | '/about'
  | '/chat'

export interface PublicSiteRoute {
  path: PublicRoutePath
  title: string
  enTitle: string
  description: string
}

export interface SiteNavigationItem {
  path: string
  label: string
  reason?: string
}

/**
 * 主站公开可访问页面单一真相源：
 * - 严格仅包含公开页面，绝不包含 /admin* 或 /api*；
 * - 供 GET /api/site/context、Markdown 站内链接校验与 /chat 站内向导跳转卡共用。
 */
export const PUBLIC_SITE_ROUTES: readonly PublicSiteRoute[] = [
  {
    path: '/',
    title: '首页 · Studio',
    enTitle: 'Home',
    description: '个人主站概览、精选作品模块与常驻执砚人青砚入口。',
  },
  {
    path: '/projects',
    title: '作品与模块',
    enTitle: 'Projects',
    description: '持续维护的开源器物、实时版本发布、实习实践与归档项目全览。',
  },
  {
    path: '/notes',
    title: '片羽随记',
    enTitle: 'Notes',
    description: '公开的碎片笔记、工程随想与阶段记录。',
  },
  {
    path: '/experience',
    title: '履历时间线',
    enTitle: 'Experience',
    description: '实习经历、校园社区与技术成长轨迹。',
  },
  {
    path: '/about',
    title: '关于我',
    enTitle: 'About',
    description: '郭金波（PGD618）的个人简介、性格档案、兴趣爱好与公开联系方式。',
  },
  {
    path: '/chat',
    title: '与青砚对话',
    enTitle: 'Qingyan',
    description: '与主站常驻 AI 数字管家「青砚」对话，了解项目实践与技术架构。',
  },
] as const

const PUBLIC_ROUTE_MAP = new Map<string, PublicSiteRoute>(
  PUBLIC_SITE_ROUTES.map(route => [route.path, route])
)

const CONTROL_CHAR_RE = /[\u0000-\u001f\u007f]/
const SAFE_HASH_SLUG_RE = /^[a-zA-Z0-9][a-zA-Z0-9_-]{0,63}$/
const MAX_NAVIGATION_ITEMS = 3
const MAX_LABEL_LENGTH = 40
const MAX_REASON_LENGTH = 80

export function getPublicSiteRoute(pathname: string): PublicSiteRoute | undefined {
  return PUBLIC_ROUTE_MAP.get(pathname)
}

/**
 * 严格校验并规范化站内相对路径：
 * - 仅允许 PUBLIC_SITE_ROUTES 中的 6 个公开页面；
 * - `/projects` 支持安全的 `#slug` 锚点或经 `getProjectById` 校验的 `?id=<projectId>`；
 * - 严格拦截 `/admin`、`/api`、`//`、`\`、`..`、编码穿越、未知路径及危险协议。
 */
export function sanitizePublicInternalHref(raw: unknown): string | null {
  if (typeof raw !== 'string') return null
  const trimmed = raw.trim()
  if (!trimmed || CONTROL_CHAR_RE.test(trimmed)) return null

  // 必须是以单个 `/` 开头的站内相对路径，拦截 `//evil`、`/\evil`、反斜杠与任意空白
  if (
    !trimmed.startsWith('/') ||
    trimmed.startsWith('//') ||
    trimmed.startsWith('/\\') ||
    trimmed.includes('\\') ||
    /\s/.test(trimmed)
  ) {
    return null
  }

  const hashIdx = trimmed.indexOf('#')
  const beforeHash = hashIdx === -1 ? trimmed : trimmed.slice(0, hashIdx)
  const rawHash = hashIdx === -1 ? '' : trimmed.slice(hashIdx + 1)

  const queryIdx = beforeHash.indexOf('?')
  const rawPathname = queryIdx === -1 ? beforeHash : beforeHash.slice(0, queryIdx)
  const rawQuery = queryIdx === -1 ? '' : beforeHash.slice(queryIdx + 1)

  // 禁止路径中出现连续斜杠、`.` / `..` 段落或任意百分号编码（阻断 %2e%2e / %2f / %5c 穿越）
  if (
    rawPathname.includes('//') ||
    rawPathname.includes('%') ||
    rawPathname.split('/').some(seg => seg === '.' || seg === '..')
  ) {
    return null
  }

  let parsed: URL
  try {
    parsed = new URL(trimmed, 'https://internal.invalid')
  } catch {
    return null
  }

  if (parsed.origin !== 'https://internal.invalid') {
    return null
  }

  const normalizedPathname =
    parsed.pathname.length > 1 && parsed.pathname.endsWith('/')
      ? parsed.pathname.slice(0, -1)
      : parsed.pathname

  // 显式双保险拦截敏感前缀
  if (
    normalizedPathname === '/admin' ||
    normalizedPathname.startsWith('/admin/') ||
    normalizedPathname === '/api' ||
    normalizedPathname.startsWith('/api/')
  ) {
    return null
  }

  if (!PUBLIC_ROUTE_MAP.has(normalizedPathname)) {
    return null
  }

  // 非 /projects 路由不允许附加任意 query 或 hash
  if (normalizedPathname !== '/projects') {
    if (queryIdx !== -1 || hashIdx !== -1) {
      return null
    }
    return normalizedPathname
  }

  // /projects 可选带经过项目清单校验的 ?id=<projectId> 和/或安全 #slug 锚点
  let cleanQuery = ''
  if (queryIdx !== -1) {
    if (!rawQuery) return null
    const entries = Array.from(parsed.searchParams.entries())
    if (entries.length !== 1 || entries[0][0] !== 'id') {
      return null
    }
    const projectId = entries[0][1].trim()
    if (!projectId || !getProjectById(projectId)) {
      return null
    }
    cleanQuery = `?id=${encodeURIComponent(projectId)}`
  }

  let cleanHash = ''
  if (hashIdx !== -1) {
    if (!SAFE_HASH_SLUG_RE.test(rawHash)) {
      return null
    }
    cleanHash = `#${rawHash}`
  }

  return `${normalizedPathname}${cleanQuery}${cleanHash}`
}

export function isAllowedPublicInternalPath(raw: unknown): boolean {
  return sanitizePublicInternalHref(raw) !== null
}

/**
 * 提取已校验站内路径的基础路由（用于图标与默认标题匹配）。
 */
export function extractBasePublicRoutePath(href: string): PublicRoutePath | null {
  const safe = sanitizePublicInternalHref(href)
  if (!safe) return null
  const base = safe.split(/[?#]/)[0]
  return PUBLIC_ROUTE_MAP.has(base) ? (base as PublicRoutePath) : null
}

function truncateText(text: string, maxLen: number): string {
  const normalized = text.replace(/\s+/g, ' ').trim()
  const chars = Array.from(normalized)
  if (chars.length <= maxLen) return normalized
  return `${chars.slice(0, maxLen - 1).join('')}…`
}

function resolveDefaultNavigationLabel(safePath: string): string {
  const base = extractBasePublicRoutePath(safePath)
  if (base === '/projects') {
    const queryMatch = safePath.match(/\?id=([^#]+)/)
    const idFromQuery = queryMatch ? decodeURIComponent(queryMatch[1]) : null
    const hashMatch = safePath.match(/#([^?]+)$/)
    const idFromHash = hashMatch ? hashMatch[1] : null
    const project = getProjectById(idFromQuery ?? idFromHash)
    if (project) {
      return `查看 ${project.title}`
    }
  }
  const route = base ? getPublicSiteRoute(base) : undefined
  return route ? route.title : '站内页面'
}

/**
 * 对站内向导跳转条目做公开路由白名单二次校验、去重与长度约束：
 * 不合法条目（非对象、非公开路径、含 /admin 或 /api 等）直接静默丢弃。
 */
export function sanitizeNavigationItems(
  raw: unknown,
  maxItems: number = MAX_NAVIGATION_ITEMS
): SiteNavigationItem[] {
  if (!Array.isArray(raw) || maxItems <= 0) return []

  const result: SiteNavigationItem[] = []
  const seenPaths = new Set<string>()

  for (const entry of raw) {
    if (result.length >= maxItems) break
    if (!entry || typeof entry !== 'object' || Array.isArray(entry)) continue

    const obj = entry as Record<string, unknown>
    const safePath = sanitizePublicInternalHref(obj.path)
    if (!safePath || seenPaths.has(safePath)) continue
    seenPaths.add(safePath)

    const rawLabel = typeof obj.label === 'string' ? obj.label.trim() : ''
    const label = rawLabel
      ? truncateText(rawLabel, MAX_LABEL_LENGTH)
      : resolveDefaultNavigationLabel(safePath)

    const rawReason = typeof obj.reason === 'string' ? obj.reason.trim() : ''
    const reason = rawReason ? truncateText(rawReason, MAX_REASON_LENGTH) : undefined

    result.push(reason ? { path: safePath, label, reason } : { path: safePath, label })
  }

  return result
}
