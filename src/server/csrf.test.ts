import { describe, expect, it } from 'vitest'
import { NextRequest } from 'next/server'
import { verifySameOrigin } from './csrf'

function makeReq(headers: Record<string, string>, url = 'https://www.pgdream.cn/api/admin/logout') {
  return new NextRequest(url, { method: 'POST', headers })
}

describe('verifySameOrigin', () => {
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

  it('requireExplicitOrigin 时拒绝既无 Origin 也无 same-origin 头的请求', () => {
    const req = makeReq({ host: 'www.pgdream.cn' })
    expect(verifySameOrigin(req, { requireExplicitOrigin: true })).toBe(false)
    expect(verifySameOrigin(req)).toBe(true)
  })

  it('兼容反向代理 x-forwarded-host', () => {
    const req = makeReq(
      {
        'x-forwarded-host': 'www.pgdream.cn',
        origin: 'https://www.pgdream.cn',
        'sec-fetch-site': 'same-origin',
      },
      'http://127.0.0.1:3000/api/chat'
    )
    expect(verifySameOrigin(req, { requireExplicitOrigin: true })).toBe(true)
  })
})
