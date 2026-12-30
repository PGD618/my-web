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
    expect(init.redirect).toBe('manual')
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
          location: null,
          images: [],
        },
      ],
    })
  })

  it('即使上游忽略 filter 返回混合可见性记录或评论，服务端仍严格只保留顶层 PUBLIC 随记', async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          memos: [
            { name: 'memos/pub', content: '公开条目', visibility: 'PUBLIC', tags: ['open'] },
            { name: 'memos/comment', content: '评论回复', visibility: 'PUBLIC', parent: 'memos/pub' },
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

  it('正确解析 Memos attachments 图片、COS 外链、Markdown 图片与 location.placeholder，同时过滤非法协议与非图片附件', async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          memos: [
            {
              name: 'memos/sz',
              content:
                '# 深圳初印象\n\n![航站楼](https://cos.example.com/a.webp)\n![恶意](javascript:alert(1))\n\n抵达机场。',
              visibility: 'PUBLIC',
              createTime: '2026-11-23T11:58:04Z',
              location: {
                placeholder: '宝安区, 深圳市, 广东省, 中国',
                latitude: 22.709344895680204,
                longitude: 113.7960625002957,
              },
              attachments: [
                {
                  name: 'attachments/j2UinLeEmK8wTTBqXi3JAN',
                  filename: 'photo 1.jpg',
                  type: 'image/jpeg',
                  externalLink: '',
                },
                {
                  name: 'attachments/extCosImg',
                  filename: 'cos.png',
                  type: 'image/png',
                  externalLink: 'https://bucket.cos.ap-guangzhou.myqcloud.com/memo/cos.png',
                },
                {
                  name: 'attachments/badSvg',
                  filename: 'xss.svg',
                  type: 'image/svg+xml',
                  externalLink: '',
                },
                {
                  name: 'attachments/../../etc/passwd',
                  filename: 'bad.jpg',
                  type: 'image/jpeg',
                  externalLink: '',
                },
                {
                  name: 'attachments/doc1',
                  filename: 'report.pdf',
                  type: 'application/pdf',
                  externalLink: '',
                },
                {
                  name: 'attachments/badProto',
                  filename: 'bad.png',
                  type: 'image/png',
                  externalLink: 'javascript:alert(1)',
                },
              ],
            },
          ],
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      )
    )

    const res = await getPublicMemos(
      { PUBLIC_MEMOS_URL: 'https://memos.pgdream.cn/' },
      fetchMock as unknown as typeof fetch
    )

    expect(res.configured).toBe(true)
    expect(res.items).toHaveLength(1)
    const item = res.items[0]
    expect(item.location).toBe('宝安区, 深圳市, 广东省, 中国')
    expect(item.content).toBe('# 深圳初印象\n\n抵达机场。')
    expect(item.images).toEqual([
      {
        id: 'attachments/j2UinLeEmK8wTTBqXi3JAN',
        url: '/api/notes/media/file/attachments/j2UinLeEmK8wTTBqXi3JAN/photo%201.jpg',
        thumbnailUrl:
          '/api/notes/media/file/attachments/j2UinLeEmK8wTTBqXi3JAN/photo%201.jpg?thumbnail=true',
        alt: 'photo 1.jpg',
      },
      {
        id: 'attachments/extCosImg',
        url: 'https://bucket.cos.ap-guangzhou.myqcloud.com/memo/cos.png',
        thumbnailUrl: 'https://bucket.cos.ap-guangzhou.myqcloud.com/memo/cos.png',
        alt: 'cos.png',
      },
      {
        id: 'memos/sz-md-img-0',
        url: 'https://cos.example.com/a.webp',
        thumbnailUrl: 'https://cos.example.com/a.webp',
        alt: '航站楼',
      },
    ])
    // M-02: 输出中绝不泄露底层 Memos 私有子域名
    expect(JSON.stringify(res)).not.toContain('memos.pgdream.cn')
  })

  it('纯图片公开随记（无正文）与仅空白 location 均能优雅处理', async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          memos: [
            {
              name: 'memos/photo-only',
              content: '   ',
              visibility: 'PUBLIC',
              location: { placeholder: '   ', latitude: 40.0, longitude: 116.3 },
              attachments: [
                {
                  name: 'attachments/NMFNzeAfzusJcpiQEdjd72',
                  filename: 'image.png',
                  type: 'image/png',
                  externalLink: '',
                },
              ],
            },
          ],
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      )
    )

    const res = await getPublicMemos(
      { PUBLIC_MEMOS_URL: 'https://memos.pgdream.cn' },
      fetchMock as unknown as typeof fetch
    )

    expect(res.configured).toBe(true)
    expect(res.items).toHaveLength(1)
    expect(res.items[0].location).toBeNull()
    expect(res.items[0].content).toBe('')
    expect(res.items[0].images).toHaveLength(1)
  })

  it('拦截编码路径穿越（%2e%2e / %2E%2E / %2f / 非法编码），仅放行合法相对附件路径', async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          memos: [
            {
              name: 'memos/traversal-check',
              content: [
                '安全测试',
                '![ok](/file/attachments/validUid_1/photo%201.jpg)',
                '![enc1](/file/attachments/validUid_1/%2e%2e/%2e%2e/secret.jpg)',
                '![enc2](/file/attachments/validUid_1/%2E%2E%2Fsecret.jpg)',
                '![enc3](/file/attachments/validUid_1/%2e%2e%5csecret.jpg)',
                '![badpct](/file/attachments/validUid_1/%E0%A4%A.jpg)',
              ].join('\n'),
              visibility: 'PUBLIC',
            },
          ],
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      )
    )

    const res = await getPublicMemos(
      { PUBLIC_MEMOS_URL: 'https://memos.pgdream.cn' },
      fetchMock as unknown as typeof fetch
    )

    expect(res.configured).toBe(true)
    expect(res.items).toHaveLength(1)
    expect(res.items[0].images).toEqual([
      {
        id: 'memos/traversal-check-md-img-0',
        url: '/api/notes/media/file/attachments/validUid_1/photo%201.jpg',
        thumbnailUrl:
          '/api/notes/media/file/attachments/validUid_1/photo%201.jpg?thumbnail=true',
        alt: 'ok',
      },
    ])
    expect(JSON.stringify(res)).not.toContain('memos.pgdream.cn')
  })

  it('M-02: PUBLIC_MEMOS_ENABLED=true 复用 PRIVATE_MEMOS_URL 时，同源绝对附件链接也重写为代理路径，且剔除外部 SVG 与私有子域', async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          memos: [
            {
              name: 'memos/privacy',
              content: [
                '测试图片隐私隔离',
                '![same](https://memos.private.example/file/attachments/u1/pic.png)',
                '![svg](https://cdn.example.com/evil.svg)',
                '![priv](https://mail.pgdream.cn/secret.png)',
              ].join('\n'),
              visibility: 'PUBLIC',
            },
          ],
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      )
    )

    const res = await getPublicMemos(
      {
        PRIVATE_MEMOS_URL: 'https://memos.private.example',
        PUBLIC_MEMOS_ENABLED: 'true',
      },
      fetchMock as unknown as typeof fetch
    )

    expect(res.configured).toBe(true)
    expect(res.items[0].images).toEqual([
      {
        id: 'memos/privacy-md-img-0',
        url: '/api/notes/media/file/attachments/u1/pic.png',
        thumbnailUrl: '/api/notes/media/file/attachments/u1/pic.png?thumbnail=true',
        alt: 'same',
      },
    ])
    const serialized = JSON.stringify(res)
    expect(serialized).not.toContain('memos.private.example')
    expect(serialized).not.toContain('mail.pgdream.cn')
    expect(serialized).not.toContain('evil.svg')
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
