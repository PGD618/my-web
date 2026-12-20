import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { NextRequest } from 'next/server'
import { POST } from './route'
import { ADMIN_SESSION_COOKIE, signSessionToken } from '@/server/auth'

const TEST_SECRET = 'test-secret-key-at-least-32-characters-long!'

function makeReq(options: { cookie?: string; sameOrigin?: boolean } = {}) {
  const headers: Record<string, string> = {}
  if (options.cookie) {
    headers.cookie = `${ADMIN_SESSION_COOKIE}=${options.cookie}`
  }
  if (options.sameOrigin !== false) {
    headers.origin = 'https://www.pgdream.cn'
    headers['sec-fetch-site'] = 'same-origin'
  }
  return new NextRequest('https://www.pgdream.cn/api/admin/ingest/sync', {
    method: 'POST',
    headers,
  })
}

describe('POST /api/admin/ingest/sync', () => {
  let ownerCookie: string

  beforeEach(async () => {
    vi.stubEnv('JWT_SECRET', TEST_SECRET)
    vi.stubEnv('AI_AGENT_URL', 'http://127.0.0.1:8000')
    vi.stubEnv('AI_AGENT_SERVICE_TOKEN', 'agent-service-token')
    ownerCookie = await signSessionToken()
  })

  afterEach(() => {
    vi.unstubAllEnvs()
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
  })

  it('未登录访客返回 401，缺失同源头返回 403', async () => {
    expect((await POST(makeReq())).status).toBe(401)
    expect((await POST(makeReq({ cookie: ownerCookie, sameOrigin: false }))).status).toBe(403)
  })

  it('站主同源请求转发到 agent POST /admin/ingest/sync', async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ ok: true, chunks: 12 }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      })
    )
    vi.stubGlobal('fetch', fetchMock)

    const res = await POST(makeReq({ cookie: ownerCookie }))
    expect(res.status).toBe(200)
    expect(await res.json()).toEqual({ ok: true, chunks: 12 })

    const [url, init] = fetchMock.mock.calls[0] as [URL, RequestInit]
    expect(url.toString()).toBe('http://127.0.0.1:8000/admin/ingest/sync')
    expect(init.method).toBe('POST')
  })
})
