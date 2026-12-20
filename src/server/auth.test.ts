import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { NextRequest } from 'next/server'
import { SignJWT, decodeJwt } from 'jose'
import {
  ADMIN_SESSION_COOKIE,
  JWT_AUDIENCE,
  JWT_ISSUER,
  getRole,
  getRoleFromCookies,
  signSessionToken,
} from './auth'

const TEST_SECRET = 'test-secret-key-at-least-32-characters-long!'

describe('auth', () => {
  beforeEach(() => {
    vi.stubEnv('JWT_SECRET', TEST_SECRET)
  })

  afterEach(() => {
    vi.unstubAllEnvs()
    vi.restoreAllMocks()
  })

  it('签发包含 iss/aud/role/exp 的 HS256 JWT，并校验通过返回 owner', async () => {
    const token = await signSessionToken()
    const payload = decodeJwt(token)

    expect(payload.role).toBe('owner')
    expect(payload.iss).toBe(JWT_ISSUER)
    expect(payload.aud).toBe(JWT_AUDIENCE)
    expect(typeof payload.iat).toBe('number')
    expect(typeof payload.exp).toBe('number')

    const req = new NextRequest('https://www.pgdream.cn/api/admin/session', {
      headers: { cookie: `${ADMIN_SESSION_COOKIE}=${token}` },
    })
    expect(await getRole(req)).toBe('owner')

    const cookieStore = {
      get: (name: string) => (name === ADMIN_SESSION_COOKIE ? { name, value: token } : undefined),
    }
    expect(await getRoleFromCookies(cookieStore)).toBe('owner')
  })

  it('缺失或非法 cookie 返回 guest', async () => {
    const noCookieReq = new NextRequest('https://www.pgdream.cn/api/admin/session')
    expect(await getRole(noCookieReq)).toBe('guest')

    const badCookieReq = new NextRequest('https://www.pgdream.cn/api/admin/session', {
      headers: { cookie: `${ADMIN_SESSION_COOKIE}=not.a.valid.jwt` },
    })
    expect(await getRole(badCookieReq)).toBe('guest')
  })

  it('拒绝 iss 或 aud 不匹配的令牌', async () => {
    const key = new TextEncoder().encode(TEST_SECRET)

    const wrongIssToken = await new SignJWT({ role: 'owner' })
      .setProtectedHeader({ alg: 'HS256' })
      .setIssuer('other-service')
      .setAudience(JWT_AUDIENCE)
      .setIssuedAt()
      .setExpirationTime('1h')
      .sign(key)

    const wrongAudToken = await new SignJWT({ role: 'owner' })
      .setProtectedHeader({ alg: 'HS256' })
      .setIssuer(JWT_ISSUER)
      .setAudience('wrong-aud')
      .setIssuedAt()
      .setExpirationTime('1h')
      .sign(key)

    const legacyNoClaimsToken = await new SignJWT({ role: 'owner' })
      .setProtectedHeader({ alg: 'HS256' })
      .setIssuedAt()
      .setExpirationTime('1h')
      .sign(key)

    for (const token of [wrongIssToken, wrongAudToken, legacyNoClaimsToken]) {
      const req = new NextRequest('https://www.pgdream.cn/api/admin/session', {
        headers: { cookie: `${ADMIN_SESSION_COOKIE}=${token}` },
      })
      expect(await getRole(req)).toBe('guest')
    }
  })

  it('拒绝 role 非 owner、密钥不匹配或已过期令牌', async () => {
    const key = new TextEncoder().encode(TEST_SECRET)
    const otherKey = new TextEncoder().encode('another-secret-key-at-least-32-characters!')

    const guestRoleToken = await new SignJWT({ role: 'guest' })
      .setProtectedHeader({ alg: 'HS256' })
      .setIssuer(JWT_ISSUER)
      .setAudience(JWT_AUDIENCE)
      .setIssuedAt()
      .setExpirationTime('1h')
      .sign(key)

    const wrongSecretToken = await new SignJWT({ role: 'owner' })
      .setProtectedHeader({ alg: 'HS256' })
      .setIssuer(JWT_ISSUER)
      .setAudience(JWT_AUDIENCE)
      .setIssuedAt()
      .setExpirationTime('1h')
      .sign(otherKey)

    const expiredToken = await new SignJWT({ role: 'owner' })
      .setProtectedHeader({ alg: 'HS256' })
      .setIssuer(JWT_ISSUER)
      .setAudience(JWT_AUDIENCE)
      .setIssuedAt(Math.floor(Date.now() / 1000) - 3600)
      .setExpirationTime(Math.floor(Date.now() / 1000) - 10)
      .sign(key)

    for (const token of [guestRoleToken, wrongSecretToken, expiredToken]) {
      const req = new NextRequest('https://www.pgdream.cn/api/admin/session', {
        headers: { cookie: `${ADMIN_SESSION_COOKIE}=${token}` },
      })
      expect(await getRole(req)).toBe('guest')
    }
  })

  it('生产环境下 JWT_SECRET 过短时拒绝签发', async () => {
    vi.stubEnv('NODE_ENV', 'production')
    vi.stubEnv('JWT_SECRET', 'too-short')
    await expect(signSessionToken()).rejects.toThrow(/at least 16 characters/i)
  })
})
