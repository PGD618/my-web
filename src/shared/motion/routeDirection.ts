export type RouteTransitionKind =
  | 'initial'
  | 'curtain'    // /          画卷启幕：双开墨幕自中央分开
  | 'ink-bloom'  // /chat      宣纸滴墨：圆形光圈自中心晕开
  | 'blueprint'  // /projects  架构扫描：自左向右水平显影与纵光线
  | 'unfurl'     // /experience 长卷徐展：自上而下垂直展开
  | 'focus'      // /about     柔焦入室：镜头微缩定焦与四角取景框
  | 'vault'      // /admin*    静室双闸：中央水平线上下启合

export function getRouteTransitionKind(
  previousPathname: string | null,
  nextPathname: string
): RouteTransitionKind {
  if (!previousPathname || previousPathname === nextPathname) {
    return 'initial'
  }

  if (nextPathname === '/admin' || nextPathname.startsWith('/admin/')) {
    return 'vault'
  }
  if (nextPathname === '/') {
    return 'curtain'
  }
  if (nextPathname === '/chat' || nextPathname.startsWith('/chat/')) {
    return 'ink-bloom'
  }
  if (nextPathname === '/projects' || nextPathname.startsWith('/projects/')) {
    return 'blueprint'
  }
  if (nextPathname === '/notes' || nextPathname.startsWith('/notes/')) {
    return 'unfurl'
  }
  if (nextPathname === '/experience' || nextPathname.startsWith('/experience/')) {
    return 'unfurl'
  }
  if (nextPathname === '/about' || nextPathname.startsWith('/about/')) {
    return 'focus'
  }

  return 'curtain'
}

let lastCommittedPathname: string | null = null

export function peekRouteTransition(nextPathname: string): RouteTransitionKind {
  return getRouteTransitionKind(lastCommittedPathname, nextPathname)
}

export function commitPathname(pathname: string): void {
  lastCommittedPathname = pathname
}

export function resetRouteHistoryForTest(): void {
  lastCommittedPathname = null
}
