import { beforeEach, describe, expect, it } from 'vitest'
import {
  commitPathname,
  getRouteTransitionKind,
  peekRouteTransition,
  resetRouteHistoryForTest,
} from './routeDirection'

describe('routeTransition', () => {
  beforeEach(() => {
    resetRouteHistoryForTest()
  })

  it('maps each destination route to its signature transition kind', () => {
    expect(getRouteTransitionKind(null, '/')).toBe('initial')
    expect(getRouteTransitionKind('/projects', '/projects')).toBe('initial')
    expect(getRouteTransitionKind('/about', '/')).toBe('curtain')
    expect(getRouteTransitionKind('/', '/chat')).toBe('ink-bloom')
    expect(getRouteTransitionKind('/', '/projects')).toBe('blueprint')
    expect(getRouteTransitionKind('/projects', '/experience')).toBe('unfurl')
    expect(getRouteTransitionKind('/experience', '/about')).toBe('focus')
    expect(getRouteTransitionKind('/', '/admin')).toBe('vault')
    expect(getRouteTransitionKind('/admin', '/admin/memories')).toBe('vault')
  })

  it('remains idempotent across StrictMode double-peek before commit', () => {
    expect(peekRouteTransition('/')).toBe('initial')
    expect(peekRouteTransition('/')).toBe('initial')
    commitPathname('/')

    expect(peekRouteTransition('/chat')).toBe('ink-bloom')
    expect(peekRouteTransition('/chat')).toBe('ink-bloom')
    commitPathname('/chat')

    expect(peekRouteTransition('/projects')).toBe('blueprint')
    expect(peekRouteTransition('/projects')).toBe('blueprint')
  })
})
