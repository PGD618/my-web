import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { NextRequest } from 'next/server'
import { GET } from './route'

const PRIVATE_MEMOS = 'https://memos.private.example'

function makeMediaReq(url: string) {
  return new NextRequest(url, { method: 'GET' })
}

describe('GET /api/notes/media/[...path]（M-02 同源安全媒体代理）', () => {
  beforeEach(() => {
    vi.stubEnv('PRIVATE_MEMOS_URL', PRIVATE_MEMOS)
    vi.stubEnv('PRIVATE_MEMOS_TOKEN', 'super-secret-memos-token')
    vi.stubEnv('PUBLIC_MEMOS_ENABLED', 'true')
  })

  afterEach(() => {
    vi.unstubAllEnvs()
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
  })

  it('未配置公开随记源时返回 404', async () => {
    vi.stubEnv('PUBLIC_MEMOS_ENABLED', 'false')
    vi.stubEnv('PUBLIC_MEMOS_URL', '')

    const res = await GET(
      makeMediaReq('https://www.pgdream.cn/api/notes/media/file/attachments/uid1/a.jpg'),
      { params: Promise.resolve({ path: ['file', 'attachments', 'uid1', 'a.jpg'] }) }
    )
    expect(res.status).toBe(404)
  })

  it('合法图片路径匿名代理返回光栅图片，透传 thumbnail=true，且不带凭证头与允许重定向', async () => {
    const fakeJpeg = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10])
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(fakeJpeg, {
        status: 200,
        headers: { 'Content-Type': 'image/jpeg; charset=binary' },
      })
    )
    vi.stubGlobal('fetch', fetchMock)

    const res = await GET(
      makeMediaReq(
        'https://www.pgdream.cn/api/notes/media/file/attachments/uid_123/photo%201.jpg?thumbnail=true&evil=1'
      ),
      { params: Promise.resolve({ path: ['file', 'attachments', 'uid_123', 'photo 1.jpg'] }) }
    )

    expect(res.status).toBe(200)
    expect(res.headers.get('content-type')).toBe('image/jpeg')
    expect(res.headers.get('x-content-type-options')).toBe('nosniff')
    expect(res.headers.get('content-security-policy')).toBe("default-src 'none'; sandbox")
    expect(res.headers.get('cross-origin-resource-policy')).toBe('same-origin')

    const body = new Uint8Array(await res.arrayBuffer())
    expect(Array.from(body)).toEqual(Array.from(fakeJpeg))

    expect(fetchMock).toHaveBeenCalledTimes(1)
    const [upstreamUrl, init] = fetchMock.mock.calls[0] as [string, RequestInit]
    expect(upstreamUrl).toBe(`${PRIVATE_MEMOS}/file/attachments/uid_123/photo%201.jpg?thumbnail=true`)
    expect(init.redirect).toBe('manual')
    const headers = new Headers(init.headers)
    expect(headers.has('authorization')).toBe(false)
    expect(headers.has('cookie')).toBe(false)
  })

  it('拦截路径穿越、双重编码与非附件白名单路径并返回 400', async () => {
    const fetchMock = vi.fn()
    vi.stubGlobal('fetch', fetchMock)

    const badPaths = [
      ['file', 'attachments', 'uid1', '..'],
      ['file', 'attachments', 'uid1', '%2e%2e'],
      ['file', 'attachments', '..', 'secret.jpg'],
      ['api', 'v1', 'memos'],
      ['file', 'other', 'uid1', 'a.jpg'],
      ['file', 'attachments', 'uid1', 'a\\b.jpg'],
    ]

    for (const segments of badPaths) {
      const res = await GET(
        makeMediaReq('https://www.pgdream.cn/api/notes/media/test'),
        { params: Promise.resolve({ path: segments }) }
      )
      expect(res.status).toBe(400)
    }

    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('拦截上游 3xx 重定向（502）且不透出 Location 头', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(
        new Response(null, {
          status: 302,
          headers: { Location: 'https://internal.secret.example/admin' },
        })
      )
    )

    const res = await GET(
      makeMediaReq('https://www.pgdream.cn/api/notes/media/file/attachments/uid1/a.jpg'),
      { params: Promise.resolve({ path: ['file', 'attachments', 'uid1', 'a.jpg'] }) }
    )
    expect(res.status).toBe(502)
    expect(res.headers.get('location')).toBeNull()
    expect(await res.text()).not.toContain('internal.secret.example')
  })

  it('拒绝上游返回 image/svg+xml 或 text/html 并返回 415', async () => {
    for (const contentType of ['image/svg+xml', 'text/html; charset=utf-8', 'application/json']) {
      vi.stubGlobal(
        'fetch',
        vi.fn().mockResolvedValue(
          new Response('<svg onload=alert(1)>', {
            status: 200,
            headers: { 'Content-Type': contentType },
          })
        )
      )

      const res = await GET(
        makeMediaReq('https://www.pgdream.cn/api/notes/media/file/attachments/uid1/x.svg'),
        { params: Promise.resolve({ path: ['file', 'attachments', 'uid1', 'x.svg'] }) }
      )
      expect(res.status).toBe(415)
    }
  })

  it('拒绝超过 10MB 体积上限的上游响应并返回 413', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(
        new Response(new Uint8Array(16), {
          status: 200,
          headers: {
            'Content-Type': 'image/png',
            'Content-Length': String(11 * 1024 * 1024),
          },
        })
      )
    )

    const res = await GET(
      makeMediaReq('https://www.pgdream.cn/api/notes/media/file/attachments/uid1/big.png'),
      { params: Promise.resolve({ path: ['file', 'attachments', 'uid1', 'big.png'] }) }
    )
    expect(res.status).toBe(413)
  })
})
