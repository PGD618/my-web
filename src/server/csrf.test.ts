import { afterEach, describe, expect, it, vi } from 'vitest'
import { NextRequest } from 'next/server'
import { verifySameOrigin } from './csrf'

function makeReq(headers: Record<string, string>, url = 'https://www.pgdream.cn/api/admin/logout') {
  return new NextRequest(url, { method: 'POST', headers })
}

describe('verifySameOrigin', () => {
  afterEach(() => {
    vi.unstubAllEnvs()
  })

  it('允许同源 Origin 与 Sec-Fetch-Site: same-origin', () => {
    const req = makeReq({
      host: 'www.pgdream.cn',
      origin: 'https://www.pgdream.cn',
      'sec-fetch-site': 'same-origin',
    })
    expect(verifySameOrigin(req, { requireExplicitOrigin: true })).toBe(true)
  })

  it('拒绝跨站 Origin 或 Sec-Fetch-Site: cross-site', () => {
    expect(
      verifySameOrigin(
        makeReq({
          host: 'www.pgdream.cn',
          origin: 'https://evil.example',
          'sec-fetch-site': 'cross-site',
        }),
        { requireExplicitOrigin: true }
      )
    ).toBe(false)

    expect(
      verifySameOrigin(
        makeReq({
          host: 'www.pgdream.cn',
          origin: 'https://www.pgdream.cn',
          'sec-fetch-site': 'cross-site',
        })
      )
    ).toBe(false)
  })

  it('拒绝伪造 X-Forwarded-Host 与 Origin 组合绕过同源校验', () => {
    expect(
      verifySameOrigin(
        makeReq({
          'x-forwarded-host': 'evil.example',
          origin: 'https://evil.example',
          'sec-fetch-site': 'same-origin',
        }),
        { requireExplicitOrigin: true }
      )
    ).toBe(false)

    expect(
      verifySameOrigin(
        makeReq(
          {
            'x-forwarded-host': 'evil.example',
            origin: 'https://evil.example',
          },
          'http://127.0.0.1:3000/api/chat'
        ),
        { requireExplicitOrigin: true }
      )
    ).toBe(false)
  })

  it('拒绝协议降级（http Origin 访问 https 站点）与 Origin: null', () => {
    expect(
      verifySameOrigin(
        makeReq({
          origin: 'http://www.pgdream.cn',
        }),
        { requireExplicitOrigin: true }
      )
    ).toBe(false)

    expect(
      verifySameOrigin(
        makeReq({
          origin: 'null',
        }),
        { requireExplicitOrigin: true }
      )
    ).toBe(false)
  })

  it('requireExplicitOrigin 时拒绝既无 Origin 也无 same-origin 头的请求', () => {
    const req = makeReq({ host: 'www.pgdream.cn' })
    expect(verifySameOrigin(req, { requireExplicitOrigin: true })).toBe(false)
    expect(verifySameOrigin(req)).toBe(true)
  })

  it('支持同源 Referer 与 Sec-Fetch-Site: same-origin 回退', () => {
    expect(
      verifySameOrigin(
        makeReq({
          referer: 'https://www.pgdream.cn/chat',
        }),
        { requireExplicitOrigin: true }
      )
    ).toBe(true)

    expect(
      verifySameOrigin(
        makeReq({
          referer: 'https://evil.example/chat',
        }),
        { requireExplicitOrigin: true }
      )
    ).toBe(false)

    expect(
      verifySameOrigin(
        makeReq({
          'sec-fetch-site': 'same-origin',
        }),
        { requireExplicitOrigin: true }
      )
    ).toBe(true)
  })

  it('仅对白名单内域名兼容反向代理 x-forwarded-host（含 NEXT_PUBLIC_SITE_URL / VERCEL_URL）', () => {
    const req = makeReq(
      {
        'x-forwarded-host': 'www.pgdream.cn',
        origin: 'https://www.pgdream.cn',
        'sec-fetch-site': 'same-origin',
      },
      'http://127.0.0.1:3000/api/chat'
    )
    expect(verifySameOrigin(req, { requireExplicitOrigin: true })).toBe(true)

    vi.stubEnv('VERCEL_URL', 'my-web-preview.vercel.app')
    const previewReq = makeReq(
      {
        'x-forwarded-host': 'my-web-preview.vercel.app',
        origin: 'https://my-web-preview.vercel.app',
      },
      'http://127.0.0.1:3000/api/chat'
    )
    expect(verifySameOrigin(previewReq, { requireExplicitOrigin: true })).toBe(true)
  })
})
