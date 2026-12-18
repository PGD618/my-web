// 仅在服务端运行：读取私人自托管服务（Memos、BeeCount 等）的地址配置与在线状态探测。
// 绝不在任何公开页面或客户端组件中 import，确保访客侧零暴露。

import type {
  PrivateAppAccent,
  PrivateAppIcon,
  PrivateAppStatus,
  PrivateAppView,
} from '@/features/admin/types'

export interface PrivateAppRecord extends PrivateAppView {
  /** 仅服务端健康探测用，不下发给客户端 */
  healthPath?: string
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
      })
    }
    return result
  } catch {
    return []
  }
}

/**
 * 获取全部私人应用配置（含服务端健康探测路径）。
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

async function pingUrl(url: string): Promise<boolean> {
  try {
    const res = await fetch(url, {
      method: 'GET',
      cache: 'no-store',
      redirect: 'manual',
      signal: AbortSignal.timeout(PROBE_TIMEOUT_MS),
    })
    // 2xx / 3xx / 401 / 403 均说明服务进程存活（含受登录保护的私有页）
    return res.status < 500 && res.status !== 404
  } catch {
    return false
  }
}

/** 服务端探测单个私人应用是否在线，避免浏览器跨域或直接暴露探测细节。 */
export async function probePrivateAppStatus(app: PrivateAppRecord): Promise<PrivateAppStatus> {
  if (!app.url) return 'unconfigured'

  if (app.healthPath) {
    const normalizedPath = app.healthPath.startsWith('/') ? app.healthPath : `/${app.healthPath}`
    try {
      const base = new URL(app.url)
      const target = new URL(normalizedPath, base)
      if (target.origin === base.origin && (await pingUrl(target.toString()))) {
        return 'online'
      }
    } catch {
      // ignore malformed healthPath
    }
  }

  return (await pingUrl(app.url)) ? 'online' : 'offline'
}
