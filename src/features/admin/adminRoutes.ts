// /api/admin/[...path] 允许转发的路径白名单。只放 agent（my-web-agent/src/agent/api/admin/*）
// 现在实际存在、且这边要用到的接口；不在名单里的请求一律 404，不转发。
// `:id` 仅允许安全标识符字符，严禁 `.` / `..` / `/` 或控制字符以彻底杜绝路径穿越。

export interface AdminRoute {
  method: 'GET' | 'POST' | 'DELETE'
  pattern: string
  /** 是否把请求体原样转发给 agent */
  forwardBody?: boolean
  /** 允许透传给上游的查询参数名白名单 */
  allowedQueryParams?: readonly string[]
}

export const ADMIN_ROUTES: readonly AdminRoute[] = [
  { method: 'GET', pattern: 'memories' },
  { method: 'GET', pattern: 'memories/narrative', allowedQueryParams: ['refresh'] },
  { method: 'DELETE', pattern: 'memories/:id' },
  { method: 'POST', pattern: 'memories/feedback', forwardBody: true },
]

const SAFE_ID_PATTERN = /^[A-Za-z0-9_.:-]{1,128}$/

function isSafePathId(segment: string): boolean {
  if (!segment || segment === '.' || segment === '..') return false
  return SAFE_ID_PATTERN.test(segment)
}

function safeDecode(segment: string): string | null {
  try {
    return decodeURIComponent(segment)
  } catch {
    return null
  }
}

/**
 * 在白名单里查找匹配的路由。匹配成功返回 agent 侧路径（`/admin/...`，每段都已
 * encodeURIComponent）和对应的路由项；不匹配或含非法路径段返回 null。
 */
export function matchAdminRoute(
  method: string,
  segments: string[]
): { route: AdminRoute; agentPath: string } | null {
  const decoded: string[] = []
  for (const seg of segments) {
    const val = safeDecode(seg)
    if (val === null) return null
    decoded.push(val)
  }

  for (const route of ADMIN_ROUTES) {
    if (route.method !== method) continue
    const parts = route.pattern.split('/')
    if (parts.length !== decoded.length) continue

    const ok = parts.every((part, i) =>
      part === ':id' ? isSafePathId(decoded[i]) : part === decoded[i]
    )
    if (ok) {
      return {
        route,
        agentPath: '/admin/' + decoded.map(s => encodeURIComponent(s)).join('/'),
      }
    }
  }
  return null
}

/** 仅保留路由白名单中声明的查询参数，屏蔽未知参数透传 */
export function filterQuerySearch(
  searchParams: URLSearchParams,
  allowedParams?: readonly string[]
): string {
  if (!allowedParams || allowedParams.length === 0) return ''
  const filtered = new URLSearchParams()
  for (const key of allowedParams) {
    const value = searchParams.get(key)
    if (value !== null) {
      filtered.set(key, value)
    }
  }
  const qs = filtered.toString()
  return qs ? `?${qs}` : ''
}
