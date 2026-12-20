import { afterEach, describe, expect, it } from 'vitest'
import {
  clearAttempts,
  getClientKey,
  isRateLimited,
  recordFailedAttempt,
  resetRateLimitersForTests,
  SlidingWindowLimiter,
} from './rateLimit'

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

describe('login rate limiters (anti-self-DoS)', () => {
  afterEach(() => {
    resetRateLimitersForTests()
  })

  it('单 IP 连续失败 5 次触发限流，登录成功 clearAttempts 后恢复', () => {
    for (let i = 0; i < 4; i++) {
      recordFailedAttempt('203.0.113.5')
      expect(isRateLimited('203.0.113.5')).toBe(false)
    }
    recordFailedAttempt('203.0.113.5')
    expect(isRateLimited('203.0.113.5')).toBe(true)

    clearAttempts('203.0.113.5')
    expect(isRateLimited('203.0.113.5')).toBe(false)
  })

  it('外部海量不同 IP 撞库时，干净的站主 IP 不会被全局限流自锁（防自锁 DoS）', () => {
    for (let i = 0; i < 120; i++) {
      const octet2 = Math.floor(i / 250) + 1
      const octet3 = (i % 250) + 1
      recordFailedAttempt(`198.${octet2}.${octet3}.10`)
    }

    // 站主的干净 IP 从未失败过，必须允许登录
    const ownerIp = '203.0.113.88'
    expect(isRateLimited(ownerIp)).toBe(false)

    // 全局受攻击期间，新出现的攻击 IP 失败 2 次即收紧拦截（而非 5 次）
    const attackerIp = '192.0.2.77'
    recordFailedAttempt(attackerIp)
    expect(isRateLimited(attackerIp)).toBe(false)
    recordFailedAttempt(attackerIp)
    expect(isRateLimited(attackerIp)).toBe(true)

    // 站主成功登录后清理全局告警态
    clearAttempts(ownerIp)
    expect(isRateLimited(attackerIp)).toBe(false)
  })
})

describe('getClientKey', () => {
  it('按不可伪造边缘头优先级读取：x-vercel-forwarded-for > cf-connecting-ip > x-real-ip > x-forwarded-for 末尾', () => {
    const vercelReq = new Request('https://www.pgdream.cn/api/chat', {
      headers: {
        'x-vercel-forwarded-for': '203.0.113.1',
        'cf-connecting-ip': '203.0.113.2',
        'x-real-ip': '203.0.113.3',
        'x-forwarded-for': '198.51.100.99, 203.0.113.4',
      },
    })
    expect(getClientKey(vercelReq)).toBe('203.0.113.1')

    const cfReq = new Request('https://www.pgdream.cn/api/chat', {
      headers: {
        'cf-connecting-ip': '203.0.113.2',
        'x-real-ip': '203.0.113.3',
        'x-forwarded-for': '198.51.100.99, 203.0.113.4',
      },
    })
    expect(getClientKey(cfReq)).toBe('203.0.113.2')

    const realIpReq = new Request('https://www.pgdream.cn/api/chat', {
      headers: {
        'x-real-ip': '203.0.113.10',
        'x-forwarded-for': '198.51.100.99, 203.0.113.10',
      },
    })
    expect(getClientKey(realIpReq)).toBe('203.0.113.10')

    const xffOnlyReq = new Request('https://www.pgdream.cn/api/chat', {
      headers: {
        'x-forwarded-for': '198.51.100.99, 203.0.113.42',
      },
    })
    expect(getClientKey(xffOnlyReq)).toBe('203.0.113.42')

    expect(getClientKey(new Request('https://www.pgdream.cn/api/chat'))).toBe('unknown')
  })
})
