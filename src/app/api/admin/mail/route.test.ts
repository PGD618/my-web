import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { NextRequest } from 'next/server'
import { SignJWT } from 'jose'
import { GET } from './route'
import {
  ADMIN_SESSION_COOKIE,
  JWT_AUDIENCE,
  JWT_ISSUER,
  signSessionToken,
} from '@/server/auth'

const TEST_SECRET = 'test-secret-key-at-least-32-characters-long!'
const MAIL_URL = 'https://mail.pgdream.cn'
const MAIL_TOKEN = 'mail-summary-secret-token-xyz-987'

function makeGetReq(cookie?: string) {
  const headers: Record<string, string> = {}
  if (cookie) {
    headers.cookie = `${ADMIN_SESSION_COOKIE}=${cookie}`
  }
  return new NextRequest('https://www.pgdream.cn/api/admin/mail', {
    method: 'GET',
    headers,
  })
}

async function signNonOwnerToken(): Promise<string> {
  return new SignJWT({ role: 'guest' })
    .setProtectedHeader({ alg: 'HS256' })
    .setIssuer(JWT_ISSUER)
    .setAudience(JWT_AUDIENCE)
    .setIssuedAt()
    .setExpirationTime('1h')
    .sign(new TextEncoder().encode(TEST_SECRET))
}

describe('GET /api/admin/mail', () => {
  let ownerCookie: string

  beforeEach(async () => {
    vi.stubEnv('JWT_SECRET', TEST_SECRET)
    ownerCookie = await signSessionToken()
  })

  afterEach(() => {
    vi.unstubAllEnvs()
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
  })

  it('未登录访客或非 owner 角色严格 fail-closed 返回 401，且携带 no-store', async () => {
    const anonRes = await GET(makeGetReq())
    expect(anonRes.status).toBe(401)
    expect(anonRes.headers.get('cache-control')).toBe('no-store')

    const badCookieRes = await GET(makeGetReq('invalid.jwt.token'))
    expect(badCookieRes.status).toBe(401)

    const guestCookie = await signNonOwnerToken()
    const nonOwnerRes = await GET(makeGetReq(guestCookie))
    expect(nonOwnerRes.status).toBe(401)
  })

  it('未配置 PRIVATE_MAIL_URL 或 PRIVATE_MAIL_SUMMARY_TOKEN 时优雅返回 configured: false 且不泄露任何密钥', async () => {
    vi.stubEnv('PRIVATE_MAIL_URL', MAIL_URL)
    vi.stubEnv('PRIVATE_MAIL_SUMMARY_TOKEN', '')

    const resMissingToken = await GET(makeGetReq(ownerCookie))
    expect(resMissingToken.status).toBe(200)
    expect(resMissingToken.headers.get('cache-control')).toBe('no-store')
    const body1 = await resMissingToken.json()
    expect(body1).toEqual({ configured: false })

    vi.stubEnv('PRIVATE_MAIL_URL', '')
    vi.stubEnv('PRIVATE_MAIL_SUMMARY_TOKEN', MAIL_TOKEN)
    const resMissingUrl = await GET(makeGetReq(ownerCookie))
    expect(resMissingUrl.status).toBe(200)
    const body2 = await resMissingUrl.json()
    expect(body2).toEqual({ configured: false })
    expect(JSON.stringify(body2)).not.toContain(MAIL_TOKEN)
  })

  it('拒绝非法协议或内嵌凭据的 PRIVATE_MAIL_URL 并降级返回 configured: false', async () => {
    vi.stubEnv('PRIVATE_MAIL_SUMMARY_TOKEN', MAIL_TOKEN)

    vi.stubEnv('PRIVATE_MAIL_URL', 'javascript:alert(1)')
    const jsRes = await GET(makeGetReq(ownerCookie))
    expect(jsRes.status).toBe(200)
    expect(await jsRes.json()).toEqual({ configured: false })

    vi.stubEnv('PRIVATE_MAIL_URL', 'https://admin:secret@mail.pgdream.cn')
    const credRes = await GET(makeGetReq(ownerCookie))
    expect(credRes.status).toBe(200)
    expect(await credRes.json()).toEqual({ configured: false })
  })

  it('携带 X-Summary-Token 请求 /api/v1/summary，规范化响应并剥离查询参数与多余字段', async () => {
    vi.stubEnv('PRIVATE_MAIL_URL', `${MAIL_URL}/?token=should-strip#frag`)
    vi.stubEnv('PRIVATE_MAIL_SUMMARY_TOKEN', MAIL_TOKEN)

    const fetchMock = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          status: 'ok',
          generated_at: '2026-12-21T02:30:00Z',
          internal_secret: 'must-not-leak',
          accounts: {
            total: 3,
            connected: 2,
            error: 1,
            providers: ['gmail', 'qq', '163', 'unknown-ignored'],
          },
          inbox: {
            unread_total: 14,
            unread_important: 4,
            today_received: 21,
          },
          shield: {
            active_rules: 7,
            blocked_today: 5,
            blocked_7d: 42,
            unsubscribed_total: 11,
            noisy_senders_count: 3,
          },
          latest_highlights: [
            {
              id: 'm1',
              provider: 'gmail',
              sender_name: 'GitHub',
              subject: '[my-web] Pull request opened',
              received_at: '2026-12-21T02:20:00Z',
              is_unread: true,
              raw_headers: 'hidden',
            },
            {
              id: 'm2',
              provider: 'qq',
              sender_name: 'Cloudflare',
              subject: 'SSL certificate renewed',
              received_at: '2026-12-21T01:10:00Z',
              is_unread: false,
            },
            {
              id: 'm3',
              provider: '163',
              sender_name: '招行信用卡',
              subject: '12月电子账单',
              received_at: '2026-12-20T18:00:00Z',
              is_unread: true,
            },
            {
              id: 'm4',
              provider: 'custom',
              sender_name: '',
              subject: '',
              received_at: '2026-12-20T12:00:00Z',
              is_unread: false,
            },
            {
              id: 'm5',
              provider: 'gmail',
              sender_name: 'Linear',
              subject: 'Cycle 12 summary',
              received_at: '2026-12-20T09:00:00Z',
              is_unread: false,
            },
            {
              id: 'm6-overflow',
              provider: 'gmail',
              sender_name: 'Overflow',
              subject: 'Should be sliced off',
              received_at: '2026-12-19T09:00:00Z',
              is_unread: false,
            },
          ],
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      )
    )
    vi.stubGlobal('fetch', fetchMock)

    const res = await GET(makeGetReq(ownerCookie))
    expect(res.status).toBe(200)
    expect(res.headers.get('cache-control')).toBe('no-store')

    expect(fetchMock).toHaveBeenCalledTimes(1)
    const [calledUrl, calledInit] = fetchMock.mock.calls[0] as [string, RequestInit]
    expect(calledUrl).toBe(`${MAIL_URL}/api/v1/summary`)
    expect(calledInit.method).toBe('GET')
    expect(calledInit.cache).toBe('no-store')
    expect(calledInit.redirect).toBe('manual')
    expect((calledInit.headers as Record<string, string>)['X-Summary-Token']).toBe(
      MAIL_TOKEN
    )

    const body = await res.json()
    expect(body).toEqual({
      configured: true,
      mailAppUrl: MAIL_URL,
      summary: {
        generatedAt: '2026-12-21T02:30:00Z',
        accounts: {
          total: 3,
          connected: 2,
          error: 1,
          providers: ['gmail', 'qq', '163'],
        },
        inbox: {
          unreadTotal: 14,
          unreadImportant: 4,
          todayReceived: 21,
        },
        shield: {
          activeRules: 7,
          blockedToday: 5,
          blocked7d: 42,
          unsubscribedTotal: 11,
          noisySendersCount: 3,
        },
        latestHighlights: [
          {
            id: 'm1',
            provider: 'gmail',
            senderName: 'GitHub',
            subject: '[my-web] Pull request opened',
            receivedAt: '2026-12-21T02:20:00Z',
            isUnread: true,
          },
          {
            id: 'm2',
            provider: 'qq',
            senderName: 'Cloudflare',
            subject: 'SSL certificate renewed',
            receivedAt: '2026-12-21T01:10:00Z',
            isUnread: false,
          },
          {
            id: 'm3',
            provider: '163',
            senderName: '招行信用卡',
            subject: '12月电子账单',
            receivedAt: '2026-12-20T18:00:00Z',
            isUnread: true,
          },
          {
            id: 'm4',
            provider: 'custom',
            senderName: '未知发件人',
            subject: '（无主题）',
            receivedAt: '2026-12-20T12:00:00Z',
            isUnread: false,
          },
          {
            id: 'm5',
            provider: 'gmail',
            senderName: 'Linear',
            subject: 'Cycle 12 summary',
            receivedAt: '2026-12-20T09:00:00Z',
            isUnread: false,
          },
        ],
      },
    })

    const serialized = JSON.stringify(body)
    expect(serialized).not.toContain(MAIL_TOKEN)
    expect(serialized).not.toContain('should-strip')
    expect(serialized).not.toContain('must-not-leak')
    expect(serialized).not.toContain('m6-overflow')
  })

  it('上游返回 401/500 或非法 JSON 时返回 502（不误踢站主登录态）且保留合法 mailAppUrl', async () => {
    vi.stubEnv('PRIVATE_MAIL_URL', MAIL_URL)
    vi.stubEnv('PRIVATE_MAIL_SUMMARY_TOKEN', MAIL_TOKEN)

    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(new Response('Unauthorized', { status: 401 }))
    )
    const authFailRes = await GET(makeGetReq(ownerCookie))
    expect(authFailRes.status).toBe(502)
    const authFailBody = await authFailRes.json()
    expect(authFailBody.configured).toBe(true)
    expect(authFailBody.mailAppUrl).toBe(MAIL_URL)
    expect(authFailBody.error).toContain('令牌')
    expect(JSON.stringify(authFailBody)).not.toContain(MAIL_TOKEN)

    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(new Response('<html>502</html>', { status: 200 }))
    )
    const badJsonRes = await GET(makeGetReq(ownerCookie))
    expect(badJsonRes.status).toBe(502)
    expect((await badJsonRes.json()).error).toContain('格式异常')
  })

  it('上游超时返回 504，网络异常返回 502', async () => {
    vi.stubEnv('PRIVATE_MAIL_URL', MAIL_URL)
    vi.stubEnv('PRIVATE_MAIL_SUMMARY_TOKEN', MAIL_TOKEN)

    const timeoutErr = new Error('The operation was aborted due to timeout')
    timeoutErr.name = 'TimeoutError'
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(timeoutErr))

    const timeoutRes = await GET(makeGetReq(ownerCookie))
    expect(timeoutRes.status).toBe(504)
    expect((await timeoutRes.json()).error).toContain('超时')

    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('ECONNREFUSED')))
    const netRes = await GET(makeGetReq(ownerCookie))
    expect(netRes.status).toBe(502)
    expect((await netRes.json()).error).toContain('无法连接')
  })
})
