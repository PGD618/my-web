import { afterEach, describe, expect, it } from 'vitest'
import {
  acquireChatStreamSlot,
  CHAT_MAX_CONCURRENT_GLOBAL_GUEST,
  CHAT_MAX_CONCURRENT_PER_IP,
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

describe('getClientKey（H-02 防伪造代理头）', () => {
  it('非 Vercel / 非 Cloudflare 环境下忽略伪造的 x-vercel-forwarded-for 与 cf-connecting-ip', () => {
    const reqWithSpoofedEdgeHeaders = new Request('https://www.pgdream.cn/api/chat', {
      headers: {
        'x-vercel-forwarded-for': '198.51.100.1',
        'cf-connecting-ip': '198.51.100.2',
        'x-real-ip': '203.0.113.10',
        'x-forwarded-for': '198.51.100.99, 203.0.113.42',
      },
    })
    expect(getClientKey(reqWithSpoofedEdgeHeaders, {})).toBe('203.0.113.10')

    const xffOnlyReq = new Request('https://www.pgdream.cn/api/chat', {
      headers: {
        'x-vercel-forwarded-for': '198.51.100.1',
        'cf-connecting-ip': '198.51.100.2',
        'x-forwarded-for': '198.51.100.99, 203.0.113.42',
      },
    })
    expect(getClientKey(xffOnlyReq, {})).toBe('203.0.113.42')

    const spoofOnlyReq = new Request('https://www.pgdream.cn/api/chat', {
      headers: {
        'x-vercel-forwarded-for': '198.51.100.1',
        'cf-connecting-ip': '198.51.100.2',
      },
    })
    expect(getClientKey(spoofOnlyReq, {})).toBe('unknown')
  })

  it('仅在 VERCEL=1 或显式 TRUSTED_IP_HEADER=vercel 时采信 x-vercel-forwarded-for', () => {
    const req = new Request('https://www.pgdream.cn/api/chat', {
      headers: {
        'x-vercel-forwarded-for': '203.0.113.1',
        'cf-connecting-ip': '203.0.113.2',
        'x-real-ip': '203.0.113.3',
      },
    })
    expect(getClientKey(req, { VERCEL: '1' })).toBe('203.0.113.1')
    expect(getClientKey(req, { TRUSTED_IP_HEADER: 'vercel' })).toBe('203.0.113.1')
  })

  it('仅在 TRUST_CLOUDFLARE_HEADERS=true 或 TRUSTED_IP_HEADER=cloudflare 时采信 cf-connecting-ip 且不受伪造 Vercel 头干扰', () => {
    const req = new Request('https://www.pgdream.cn/api/chat', {
      headers: {
        'x-vercel-forwarded-for': '198.51.100.99',
        'cf-connecting-ip': '203.0.113.2',
        'x-real-ip': '203.0.113.3',
      },
    })
    expect(getClientKey(req, { TRUST_CLOUDFLARE_HEADERS: 'true' })).toBe('203.0.113.2')
    expect(getClientKey(req, { TRUSTED_IP_HEADER: 'cloudflare' })).toBe('203.0.113.2')
  })

  it('支持显式固定 TRUSTED_IP_HEADER=x-real-ip 或 x-forwarded-for', () => {
    const req = new Request('https://www.pgdream.cn/api/chat', {
      headers: {
        'x-vercel-forwarded-for': '198.51.100.1',
        'x-real-ip': '203.0.113.3',
        'x-forwarded-for': '198.51.100.99, 203.0.113.42',
      },
    })
    expect(getClientKey(req, { TRUSTED_IP_HEADER: 'x-real-ip' })).toBe('203.0.113.3')
    expect(getClientKey(req, { TRUSTED_IP_HEADER: 'x-forwarded-for' })).toBe('203.0.113.42')
    expect(getClientKey(new Request('https://www.pgdream.cn/api/chat'), {})).toBe('unknown')
  })
})

describe('acquireChatStreamSlot（M-04 并发流护栏）', () => {
  afterEach(() => {
    resetRateLimitersForTests()
  })

  it('限制单 IP 与全局访客并发流数量，release 幂等释放名额', () => {
    const slots = []
    for (let i = 0; i < CHAT_MAX_CONCURRENT_PER_IP; i++) {
      const slot = acquireChatStreamSlot('203.0.113.10')
      expect(slot.allowed).toBe(true)
      slots.push(slot)
    }

    expect(acquireChatStreamSlot('203.0.113.10').allowed).toBe(false)

    // 幂等释放一次不会多减
    slots[0].release()
    slots[0].release()

    const reopened = acquireChatStreamSlot('203.0.113.10')
    expect(reopened.allowed).toBe(true)
    reopened.release()
    slots.slice(1).forEach(s => s.release())

    // 全局并发上限
    const globalSlots = []
    for (let i = 0; i < CHAT_MAX_CONCURRENT_GLOBAL_GUEST; i++) {
      const s = acquireChatStreamSlot(`198.51.100.${i + 1}`)
      expect(s.allowed).toBe(true)
      globalSlots.push(s)
    }
    expect(acquireChatStreamSlot('203.0.113.200').allowed).toBe(false)
    globalSlots.forEach(s => s.release())
  })
})
