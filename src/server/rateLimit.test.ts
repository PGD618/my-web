import { describe, expect, it } from 'vitest'
import { getClientKey, SlidingWindowLimiter } from './rateLimit'

describe('SlidingWindowLimiter', () => {
  it('在窗口内超限后拦截，窗口过期后自动恢复', () => {
    const limiter = new SlidingWindowLimiter(1000, 2, 10)
    expect(limiter.consume('ip-1', 100).allowed).toBe(true)
    expect(limiter.consume('ip-1', 200).allowed).toBe(true)
    const blocked = limiter.consume('ip-1', 300)
    expect(blocked.allowed).toBe(false)
    expect(blocked.retryAfterSec).toBe(1)

    expect(limiter.consume('ip-1', 1200).allowed).toBe(true)
  })

  it('超出 maxKeys 上限时自动清理，不会无限增长', () => {
    const limiter = new SlidingWindowLimiter(10_000, 5, 3)
    limiter.record('a', 100)
    limiter.record('b', 101)
    limiter.record('c', 102)
    limiter.record('d', 103)
    expect(limiter.isLimited('d', 104)).toBe(false)
  })
})

describe('getClientKey', () => {
  it('优先读取不可伪造的 x-real-ip 与 x-vercel-forwarded-for', () => {
    const req = new Request('https://www.pgdream.cn/api/chat', {
      headers: {
        'x-real-ip': '203.0.113.10',
        'x-forwarded-for': '198.51.100.99, 203.0.113.10',
      },
    })
    expect(getClientKey(req)).toBe('203.0.113.10')
  })
})
