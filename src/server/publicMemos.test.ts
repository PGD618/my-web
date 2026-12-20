import { describe, expect, it, vi } from 'vitest'
import { getPublicMemos } from './publicMemos'

describe('getPublicMemos', () => {
  it('未配置 PUBLIC_MEMOS_URL 且未显式开启 PUBLIC_MEMOS_ENABLED 时不回退到私有地址', async () => {
    const fetchMock = vi.fn()
    const res = await getPublicMemos(
      {
        PRIVATE_MEMOS_URL: 'https://memos.private.example',
        PRIVATE_MEMOS_TOKEN: 'secret-token-never-used',
      },
      fetchMock as unknown as typeof fetch
    )

    expect(res).toEqual({ configured: false, items: [] })
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('仅在 PUBLIC_MEMOS_ENABLED=true 时回退 PRIVATE_MEMOS_URL，且绝不附带 Authorization 头', async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          memos: [
            {
              name: 'memos/1',
              content: '公开思考 #engineering',
              visibility: 'PUBLIC',
              createTime: '2026-12-20T02:00:00Z',
            },
          ],
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      )
    )

    const res = await getPublicMemos(
      {
        PRIVATE_MEMOS_URL: 'https://memos.private.example/',
        PRIVATE_MEMOS_TOKEN: 'secret-token-must-never-be-sent',
        PUBLIC_MEMOS_ENABLED: 'true',
      },
      fetchMock as unknown as typeof fetch
    )

    expect(fetchMock).toHaveBeenCalledTimes(1)
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit]
    expect(url).toBe(
      'https://memos.private.example/api/memos?pageSize=20&filter=visibility+%3D%3D+%22PUBLIC%22'
    )
    const headers = new Headers(init.headers)
    expect(headers.has('authorization')).toBe(false)
    expect(headers.has('cookie')).toBe(false)

    expect(res).toEqual({
      configured: true,
      items: [
        {
          id: 'memos/1',
          content: '公开思考 #engineering',
          createTime: '2026-12-20T02:00:00Z',
          updateTime: null,
          tags: ['engineering'],
        },
      ],
    })
  })

  it('即使上游忽略 filter 返回混合可见性记录，服务端仍严格只保留 PUBLIC 随记', async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          memos: [
            { name: 'memos/pub', content: '公开条目', visibility: 'PUBLIC', tags: ['open'] },
            { name: 'memos/priv', content: '私密日记', visibility: 'PRIVATE' },
            { name: 'memos/prot', content: '站内可见', visibility: 'PROTECTED' },
            { name: 'memos/none', content: '缺失可见性字段' },
          ],
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      )
    )

    const res = await getPublicMemos(
      { PUBLIC_MEMOS_URL: 'https://notes.public.example' },
      fetchMock as unknown as typeof fetch
    )

    expect(res.configured).toBe(true)
    expect(res.items).toHaveLength(1)
    expect(res.items[0].id).toBe('memos/pub')
    expect(res.items[0].content).toBe('公开条目')
    expect(res.items[0].tags).toEqual(['open'])
  })

  it('上游不可达或返回错误状态时优雅降级为空列表', async () => {
    const failFetch = vi.fn().mockRejectedValue(new Error('network down'))
    const res1 = await getPublicMemos(
      { PUBLIC_MEMOS_URL: 'https://notes.public.example' },
      failFetch as unknown as typeof fetch
    )
    expect(res1).toEqual({ configured: false, items: [] })

    const errFetch = vi.fn().mockResolvedValue(new Response('error', { status: 503 }))
    const res2 = await getPublicMemos(
      { PUBLIC_MEMOS_URL: 'https://notes.public.example' },
      errFetch as unknown as typeof fetch
    )
    expect(res2).toEqual({ configured: false, items: [] })
  })
})
