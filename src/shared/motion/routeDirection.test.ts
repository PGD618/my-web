import { beforeEach, describe, expect, it } from 'vitest'
import {
  commitPathname,
  computeRouteDirection,
  getRouteRank,
  peekRouteDirection,
  resetRouteHistoryForTest,
} from './routeDirection'

describe('routeDirection', () => {
  beforeEach(() => {
    resetRouteHistoryForTest()
  })

  it('ranks main navigation routes in vertical sidebar order', () => {
    expect(getRouteRank('/')).toBe(0)
    expect(getRouteRank('/chat')).toBe(1)
    expect(getRouteRank('/projects')).toBe(2)
    expect(getRouteRank('/experience')).toBe(3)
    expect(getRouteRank('/about')).toBe(4)
    expect(getRouteRank('/unknown')).toBe(-1)
  })

  it('computes forward, backward, vault, and initial directions accurately', () => {
    expect(computeRouteDirection(null, '/')).toBe('initial')
    expect(computeRouteDirection('/projects', '/projects')).toBe('initial')
    expect(computeRouteDirection('/', '/projects')).toBe('forward')
    expect(computeRouteDirection('/chat', '/about')).toBe('forward')
    expect(computeRouteDirection('/about', '/experience')).toBe('backward')
    expect(computeRouteDirection('/projects', '/')).toBe('backward')
    expect(computeRouteDirection('/', '/admin')).toBe('vault')
    expect(computeRouteDirection('/admin', '/admin/memories')).toBe('vault')
    expect(computeRouteDirection('/admin/memories', '/chat')).toBe('vault')
  })

  it('remains idempotent across StrictMode double-peek before commit', () => {
    expect(peekRouteDirection('/')).toBe('initial')
    expect(peekRouteDirection('/')).toBe('initial')
    commitPathname('/')

    expect(peekRouteDirection('/projects')).toBe('forward')
    expect(peekRouteDirection('/projects')).toBe('forward')
    commitPathname('/projects')

    expect(peekRouteDirection('/chat')).toBe('backward')
    expect(peekRouteDirection('/chat')).toBe('backward')
  })
})
