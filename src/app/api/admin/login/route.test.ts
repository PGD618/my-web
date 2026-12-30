import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { NextRequest } from 'next/server'
import bcrypt from 'bcrypt'
import { POST } from './route'
import { ADMIN_SESSION_COOKIE } from '@/server/auth'
import { resetRateLimitersForTests } from '@/server/rateLimit'

const TEST_SECRET = 'test-secret-key-at-least-32-characters-long!'
const TEST_PASSWORD = 'studio-owner-passkey-2026'

function makeLoginReq(body: unknown, headers: Record<string, string> = {}) {
  return new NextRequest('https://www.pgdream.cn/api/admin/login', {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      origin: 'https://www.pgdream.cn',
      'sec-fetch-site': 'same-origin',
      'x-real-ip': '203.0.113.77',
      ...headers,
    },
    body: typeof body === 'string' ? body : JSON.stringify(body),
  })
}

describe('POST /api/admin/login', () => {
  let passwordHash: string

  beforeEach(async () => {
    passwordHash = await bcrypt.hash(TEST_PASSWORD, 4)
    vi.stubEnv('JWT_SECRET', TEST_SECRET)
    vi.stubEnv('ADMIN_PASSWORD_HASH', passwordHash)
    resetRateLimitersForTests()
  })

  afterEach(() => {
    vi.unstubAllEnvs()
    resetRateLimitersForTests()
  })

  it('跨站或缺失同源头时返回 403', async () => {
    const req = new NextRequest('https://www.pgdream.cn/api/admin/login', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ password: TEST_PASSWORD }),
    })
    const res = await POST(req)
    expect(res.status).toBe(403)
  })

  it('非法 JSON 返回 400', async () => {
    const res = await POST(makeLoginReq('{broken'))
    expect(res.status).toBe(400)
  })

  it('口令正确时签发 HttpOnly + SameSite=Strict Cookie', async () => {
    const res = await POST(makeLoginReq({ password: TEST_PASSWORD }))
    expect(res.status).toBe(200)
    expect(await res.json()).toEqual({ ok: true })

    const setCookie = res.headers.get('set-cookie') ?? ''
    expect(setCookie).toContain(`${ADMIN_SESSION_COOKIE}=`)
    expect(setCookie.toLowerCase()).toContain('httponly')
    expect(setCookie.toLowerCase()).toContain('samesite=strict')
  })

  it('口令错误累计 5 次触发 429 限流', async () => {
    for (let i = 0; i < 5; i++) {
      const res = await POST(makeLoginReq({ password: 'wrong-password' }))
      expect(res.status).toBe(401)
    }

    const blocked = await POST(makeLoginReq({ password: TEST_PASSWORD }))
    expect(blocked.status).toBe(429)
  })

  it('H-02: 非 Vercel 环境下轮换伪造 X-Vercel-Forwarded-For 无法绕过登录限流', async () => {
    for (let i = 0; i < 5; i++) {
      const res = await POST(
        makeLoginReq(
          { password: 'wrong-password' },
          { 'x-vercel-forwarded-for': `198.51.${i + 1}.10` }
        )
      )
      expect(res.status).toBe(401)
    }

    const stillBlocked = await POST(
      makeLoginReq(
        { password: TEST_PASSWORD },
        { 'x-vercel-forwarded-for': '198.51.99.99' }
      )
    )
    expect(stillBlocked.status).toBe(429)
  })

  it('M-04: 请求体超过 4KB 上限时返回 413', async () => {
    const oversized = await POST(
      makeLoginReq(JSON.stringify({ password: 'x'.repeat(5 * 1024) }))
    )
    expect(oversized.status).toBe(413)
  })
})
