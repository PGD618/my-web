// 仅在服务端运行：读取私人自托管服务（Memos、BeeCount 等）的地址配置、在线状态与运行版本探测。
// 绝不在任何公开页面或客户端组件中 import，确保访客侧零暴露。

import type {
  PrivateAppAccent,
  PrivateAppIcon,
  PrivateAppProbeResult,
  PrivateAppStatus,
  PrivateAppView,
} from '@/features/admin/types'

export interface PrivateAppRecord extends PrivateAppView {
  /** 仅服务端健康探测用，不下发给客户端 */
  healthPath?: string
  /** 仅服务端运行版本探测用（如 Memos /api/instance/profile、BeeCount /api/v1/version） */
  versionPath?: string
}

const VALID_ICONS = new Set<PrivateAppIcon>(['memo', 'finance', 'tool'])
const VALID_ACCENTS = new Set<PrivateAppAccent>(['emerald', 'amber', 'blue', 'violet'])
const PROBE_TIMEOUT_MS = 5000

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

export function buildSameOriginUrl(baseUrl: string, subPath: string): string | null {
  const trimmed = subPath.trim()
  if (!trimmed || trimmed.startsWith('//') || /^[a-zA-Z][a-zA-Z\d+\-.]*:/.test(trimmed)) {
    return null
  }
  try {
    const base = new URL(baseUrl)
    const basePath = base.pathname.endsWith('/') ? base.pathname : `${base.pathname}/`
    const baseWithSlash = new URL(basePath, base.origin)
    const relative = trimmed.replace(/^\/+/, '')
    const target = new URL(relative, baseWithSlash)
    if (target.origin !== base.origin) return null
    if (!target.pathname.startsWith(basePath)) return null
    return target.toString()
  } catch {
    return null
  }
}

export function isReachableStatus(status: number): boolean {
  // 仅将 2xx / 3xx / 401 / 403 视为服务进程在线（不把 400 / 404 / 405 / 429 / 5xx 误判为在线）
  return (status >= 200 && status < 400) || status === 401 || status === 403
}

function formatVersionLabel(raw: string): string {
  const cleaned = raw.trim().slice(0, 48)
  if (!cleaned) return ''
  // 以数字开头的语义化/日期版本统一补 v 前缀（如 26.12.19-dev.6afc0b7 -> v26.12.19-dev.6afc0b7）
  return /^\d/.test(cleaned) ? `v${cleaned}` : cleaned
}

/** 从私人服务版本接口的 JSON 响应中提取规范化版本号与附加信息 */
export function extractVersionFromPayload(
  payload: unknown
): { version: string | null; meta: string | null } {
  if (!payload || typeof payload !== 'object') {
    return { version: null, meta: null }
  }
  const obj = payload as Record<string, unknown>

  const rawVersion =
    typeof obj.version === 'string'
      ? obj.version
      : typeof obj.tag_name === 'string'
        ? obj.tag_name
        : ''
  const version = rawVersion ? formatVersionLabel(rawVersion) : null

  let meta: string | null = null
  if (typeof obj.recommended_app_version === 'string' && obj.recommended_app_version.trim()) {
    meta = `App ${formatVersionLabel(obj.recommended_app_version)}`
  }

  return { version, meta }
}

function parseExtraPrivateApps(raw: string | undefined): PrivateAppRecord[] {
  if (!raw?.trim()) return []
  try {
    const parsed = JSON.parse(raw)
    if (!Array.isArray(parsed)) return []

    const result: PrivateAppRecord[] = []
    for (const item of parsed) {
      if (!item || typeof item !== 'object') continue
      const id = typeof item.id === 'string' ? item.id.trim() : ''
      const name = typeof item.name === 'string' ? item.name.trim() : ''
      if (!id || !name) continue

      const icon: PrivateAppIcon = VALID_ICONS.has(item.icon) ? item.icon : 'tool'
      const accent: PrivateAppAccent = VALID_ACCENTS.has(item.accent) ? item.accent : 'blue'

      result.push({
        id,
        name,
        subtitle: typeof item.subtitle === 'string' ? item.subtitle.trim() : 'Private Service',
        description: typeof item.description === 'string' ? item.description.trim() : '',
        url: sanitizeHttpUrl(typeof item.url === 'string' ? item.url : undefined),
        icon,
        accent,
        healthPath: typeof item.healthPath === 'string' ? item.healthPath.trim() : undefined,
        versionPath: typeof item.versionPath === 'string' ? item.versionPath.trim() : undefined,
      })
    }
    return result
  } catch {
    return []
  }
}

/**
 * 获取全部私人应用配置（含服务端健康与版本探测路径）。
 * 内置 Memos 与 BeeCount，支持通过 PRIVATE_APPS_JSON 扩展更多私人服务。
 */
export function getPrivateApps(
  env: Record<string, string | undefined> = process.env
): PrivateAppRecord[] {
  const builtIn: PrivateAppRecord[] = [
    {
      id: 'memos',
      name: 'Memos',
      subtitle: 'Personal Timeline',
      description: '日常碎片、随手记与私有笔记时间线',
      url: sanitizeHttpUrl(env.PRIVATE_MEMOS_URL),
      envVar: 'PRIVATE_MEMOS_URL',
      icon: 'memo',
      accent: 'emerald',
      versionPath: '/api/instance/profile',
    },
    {
      id: 'beecount',
      name: 'BeeCount',
      subtitle: 'Personal Finance',
      description: '多端同步账本、收支统计与预算管理',
      url: sanitizeHttpUrl(env.PRIVATE_BEECOUNT_URL),
      envVar: 'PRIVATE_BEECOUNT_URL',
      icon: 'finance',
      accent: 'amber',
      healthPath: '/healthz',
      versionPath: '/api/v1/version',
    },
  ]

  const extra = parseExtraPrivateApps(env.PRIVATE_APPS_JSON)
  const seen = new Set(builtIn.map(item => item.id))
  for (const item of extra) {
    if (!seen.has(item.id)) {
      seen.add(item.id)
      builtIn.push(item)
    }
  }
  return builtIn
}

/** 剥离仅服务端使用的字段，供鉴权后的 /admin Server Component 下发给客户端。 */
export function getPrivateAppViews(
  env: Record<string, string | undefined> = process.env
): PrivateAppView[] {
  return getPrivateApps(env).map(app => ({
    id: app.id,
    name: app.name,
    subtitle: app.subtitle,
    description: app.description,
    url: app.url,
    envVar: app.envVar,
    icon: app.icon,
    accent: app.accent,
  }))
}

async function pingUrl(url: string, signal: AbortSignal): Promise<boolean> {
  try {
    const res = await fetch(url, {
      method: 'GET',
      cache: 'no-store',
      redirect: 'manual',
      signal,
    })
    return isReachableStatus(res.status)
  } catch {
    return false
  }
}

async function probeVersionEndpoint(
  url: string,
  signal: AbortSignal
): Promise<{ reachable: boolean; version: string | null; meta: string | null }> {
  try {
    const res = await fetch(url, {
      method: 'GET',
      cache: 'no-store',
      redirect: 'manual',
      headers: { Accept: 'application/json' },
      signal,
    })
    if (res.ok) {
      const contentType = res.headers.get('content-type') ?? ''
      if (contentType.includes('application/json')) {
        const json = await res.json()
        const extracted = extractVersionFromPayload(json)
        return { reachable: true, ...extracted }
      }
      return { reachable: true, version: null, meta: null }
    }
    return {
      reachable: isReachableStatus(res.status),
      version: null,
      meta: null,
    }
  } catch {
    return { reachable: false, version: null, meta: null }
  }
}

/**
 * 服务端探测单个私人应用的在线状态与当前运行版本号。
 * 并行探测并共享单次总超时预算（PROBE_TIMEOUT_MS），避免离线服务串行等待 3×5s 阻塞后台。
 */
export async function probePrivateAppInfo(app: PrivateAppRecord): Promise<PrivateAppProbeResult> {
  if (!app.url) return { status: 'unconfigured', version: null, meta: null }

  const controller = new AbortController()
  const signal = AbortSignal.any([controller.signal, AbortSignal.timeout(PROBE_TIMEOUT_MS)])

  const versionUrl = app.versionPath ? buildSameOriginUrl(app.url, app.versionPath) : null
  const healthUrl = app.healthPath ? buildSameOriginUrl(app.url, app.healthPath) : null

  const fallbackUrls = Array.from(
    new Set([healthUrl, app.url].filter((u): u is string => Boolean(u) && u !== versionUrl))
  )

  const versionTask = versionUrl ? probeVersionEndpoint(versionUrl, signal) : Promise.resolve(null)
  const fallbackTasks = fallbackUrls.map(url => pingUrl(url, signal))

  try {
    const versionResult = await versionTask
    if (versionResult?.reachable) {
      controller.abort()
      return {
        status: 'online',
        version: versionResult.version,
        meta: versionResult.meta,
      }
    }

    const fallbackResults = await Promise.all(fallbackTasks)
    return {
      status: fallbackResults.some(Boolean) ? 'online' : 'offline',
      version: null,
      meta: null,
    }
  } finally {
    controller.abort()
  }
}

/** 兼容旧调用方：仅返回在线状态。 */
export async function probePrivateAppStatus(app: PrivateAppRecord): Promise<PrivateAppStatus> {
  return (await probePrivateAppInfo(app)).status
}
