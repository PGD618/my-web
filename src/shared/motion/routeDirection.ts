export type RouteDirection = 'initial' | 'forward' | 'backward' | 'vault'

/**
 * 与左侧导航栏纵向空间顺序严格一致：
 * 向下切页（如 Home → Projects → About）为 forward，向上回切为 backward，
 * 进出私人工作台 /admin 为 vault（静谧深焦切换）。
 */
const ROUTE_ORDER: readonly string[] = [
  '/',
  '/chat',
  '/projects',
  '/experience',
  '/about',
]

export function getRouteRank(pathname: string): number {
  if (pathname === '/') return 0
  const idx = ROUTE_ORDER.findIndex(
    route => route !== '/' && (pathname === route || pathname.startsWith(`${route}/`))
  )
  return idx
}

export function isAdminRoute(pathname: string): boolean {
  return pathname === '/admin' || pathname.startsWith('/admin/')
}

export function computeRouteDirection(
  previousPathname: string | null,
  nextPathname: string
): RouteDirection {
  if (!previousPathname || previousPathname === nextPathname) {
    return 'initial'
  }

  if (isAdminRoute(previousPathname) || isAdminRoute(nextPathname)) {
    return 'vault'
  }

  const prevRank = getRouteRank(previousPathname)
  const nextRank = getRouteRank(nextPathname)

  if (prevRank === -1 || nextRank === -1 || prevRank === nextRank) {
    return 'initial'
  }

  return nextRank > prevRank ? 'forward' : 'backward'
}

let lastCommittedPathname: string | null = null

export function peekRouteDirection(nextPathname: string): RouteDirection {
  return computeRouteDirection(lastCommittedPathname, nextPathname)
}

export function commitPathname(pathname: string): void {
  lastCommittedPathname = pathname
}

export function resetRouteHistoryForTest(): void {
  lastCommittedPathname = null
}
