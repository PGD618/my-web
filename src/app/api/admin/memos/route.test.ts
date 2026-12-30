import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { NextRequest } from 'next/server'
import { GET, POST } from './route'
import { ADMIN_SESSION_COOKIE, signSessionToken } from '@/server/auth'

const TEST_SECRET = 'test-secret-key-at-least-32-characters-long!'
const MEMOS_URL = 'https://memos.private.example'
const MEMOS_TOKEN = 'memos-secret-pat-xyz'

function makeReq(
  method: 'GET' | 'POST',
  options: {
    cookie?: string
    body?: unknown
    sameOrigin?: boolean
  } = {}
) {
  const headers: Record<string, string> = {}
  if (options.cookie) {
    headers.cookie = `${ADMIN_SESSION_COOKIE}=${options.cookie}`
  }
  if (method === 'POST') {
    headers['content-type'] = 'application/json'
    if (options.sameOrigin !== false) {
      headers.origin = 'https://www.pgdream.cn'
      headers['sec-fetch-site'] = 'same-origin'
    }
  }
  return new NextRequest('https://www.pgdream.cn/api/admin/memos', {
    method,
    headers,
    body:
      method === 'POST' && options.body !== undefined
        ? typeof options.body === 'string'
          ? options.body
          : JSON.stringify(options.body)
        : undefined,
  })
}

describe('/api/admin/memos', () => {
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

  it('未登录访客访问 GET 与 POST 均返回 401', async () => {
    const getRes = await GET(makeReq('GET'))
    expect(getRes.status).toBe(401)

    const postRes = await POST(makeReq('POST', { body: { content: 'hello' } }))
    expect(postRes.status).toBe(401)
  })

  it('未配置 PRIVATE_MEMOS_URL 或 PRIVATE_MEMOS_TOKEN 时 GET 优雅返回 configured: false', async () => {
    vi.stubEnv('PRIVATE_MEMOS_URL', MEMOS_URL)
    vi.stubEnv('PRIVATE_MEMOS_TOKEN', '')

    const res = await GET(makeReq('GET', { cookie: ownerCookie }))
    expect(res.status).toBe(200)
    expect(await res.json()).toEqual({ configured: false, items: [] })
  })

  it('站主 GET 携带服务端 Bearer 令牌拉取最近 8 条并清洗响应', async () => {
    vi.stubEnv('PRIVATE_MEMOS_URL', `${MEMOS_URL}/`)
    vi.stubEnv('PRIVATE_MEMOS_TOKEN', MEMOS_TOKEN)

    const fetchMock = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          memos: [
            {
              name: 'memos/101',
              content: '完成 Batch D 联调 #my-web',
              visibility: 'PRIVATE',
              createTime: '2026-12-20T03:00:00Z',
              updateTime: '2026-12-20T03:05:00Z',
              tags: ['my-web'],
              internalSecret: 'never-expose',
            },
          ],
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      )
    )
    vi.stubGlobal('fetch', fetchMock)

    const res = await GET(makeReq('GET', { cookie: ownerCookie }))
    expect(res.status).toBe(200)

    expect(fetchMock).toHaveBeenCalledTimes(1)
    const [calledUrl, calledInit] = fetchMock.mock.calls[0] as [string, RequestInit]
    expect(calledUrl).toBe(`${MEMOS_URL}/api/memos?pageSize=8`)
    expect(calledInit.redirect).toBe('manual')
    expect((calledInit.headers as Record<string, string>).Authorization).toBe(
      `Bearer ${MEMOS_TOKEN}`
    )

    const body = await res.json()
    expect(body).toEqual({
      configured: true,
      items: [
        {
          name: 'memos/101',
          content: '完成 Batch D 联调 #my-web',
          visibility: 'PRIVATE',
          createTime: '2026-12-20T03:00:00Z',
          updateTime: '2026-12-20T03:05:00Z',
          tags: ['my-web'],
        },
      ],
    })
    expect(JSON.stringify(body)).not.toContain(MEMOS_TOKEN)
  })

  it('站主 POST 缺失显式同源头时被 CSRF 拦截返回 403', async () => {
    vi.stubEnv('PRIVATE_MEMOS_URL', MEMOS_URL)
    vi.stubEnv('PRIVATE_MEMOS_TOKEN', MEMOS_TOKEN)

    const res = await POST(
      makeReq('POST', {
        cookie: ownerCookie,
        sameOrigin: false,
        body: { content: 'test memo' },
      })
    )
    expect(res.status).toBe(403)
  })

  it('站主 POST 校验非法 content 与 visibility 返回 400', async () => {
    vi.stubEnv('PRIVATE_MEMOS_URL', MEMOS_URL)
    vi.stubEnv('PRIVATE_MEMOS_TOKEN', MEMOS_TOKEN)

    const emptyRes = await POST(
      makeReq('POST', { cookie: ownerCookie, body: { content: '   ' } })
    )
    expect(emptyRes.status).toBe(400)

    const badVisRes = await POST(
      makeReq('POST', {
        cookie: ownerCookie,
        body: { content: 'ok', visibility: 'EVERYONE' },
      })
    )
    expect(badVisRes.status).toBe(400)
  })

  it('站主 POST 同源提交合法随记时转发到 Memos 并返回 201', async () => {
    vi.stubEnv('PRIVATE_MEMOS_URL', MEMOS_URL)
    vi.stubEnv('PRIVATE_MEMOS_TOKEN', MEMOS_TOKEN)

    const fetchMock = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          name: 'memos/202',
          content: '测试新随记 #dev',
          visibility: 'PUBLIC',
          createTime: '2026-12-20T03:20:00Z',
          updateTime: null,
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      )
    )
    vi.stubGlobal('fetch', fetchMock)

    const res = await POST(
      makeReq('POST', {
        cookie: ownerCookie,
        body: { content: '  测试新随记 #dev  ', visibility: 'PUBLIC' },
      })
    )
    expect(res.status).toBe(201)

    const [calledUrl, calledInit] = fetchMock.mock.calls[0] as [string, RequestInit]
    expect(calledUrl).toBe(`${MEMOS_URL}/api/memos`)
    expect(calledInit.method).toBe('POST')
    expect(calledInit.redirect).toBe('manual')
    expect(JSON.parse(String(calledInit.body))).toEqual({
      content: '测试新随记 #dev',
      visibility: 'PUBLIC',
    })

    const json = await res.json()
    expect(json).toEqual({
      item: {
        name: 'memos/202',
        content: '测试新随记 #dev',
        visibility: 'PUBLIC',
        createTime: '2026-12-20T03:20:00Z',
        updateTime: null,
        tags: ['dev'],
      },
    })
  })

  it('M-04: POST 请求体超过 32KB 时返回 413', async () => {
    vi.stubEnv('PRIVATE_MEMOS_URL', MEMOS_URL)
    vi.stubEnv('PRIVATE_MEMOS_TOKEN', MEMOS_TOKEN)

    const oversized = await POST(
      makeReq('POST', {
        cookie: ownerCookie,
        body: JSON.stringify({ content: 'x'.repeat(40 * 1024) }),
      })
    )
    expect(oversized.status).toBe(413)
  })
})
