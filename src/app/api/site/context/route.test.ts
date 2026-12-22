import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { GET, type PublicSiteContextPayload } from './route'
import { clearReleasesCache } from '@/server/githubReleases'
import { projects } from '@/data/projects'
import { experiences } from '@/data/experiences'

describe('GET /api/site/context', () => {
  beforeEach(() => {
    clearReleasesCache()
    vi.unstubAllEnvs()
  })

  afterEach(() => {
    clearReleasesCache()
    vi.unstubAllEnvs()
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
  })

  it('聚合全站公开路由、关于页、履历、作品与最多 5 条截断后的公开随记，且绝不暴露私密数据', async () => {
    vi.stubEnv('PUBLIC_MEMOS_URL', 'https://memos.public.example')
    vi.stubEnv('PRIVATE_MEMOS_URL', 'https://memos.pgdream.cn')
    vi.stubEnv('PRIVATE_MEMOS_TOKEN', 'super-secret-memos-token')
    vi.stubEnv('PRIVATE_BEECOUNT_URL', 'https://beecount.private.example')
    vi.stubEnv('PRIVATE_BEECOUNT_TOKEN', 'super-secret-beecount-token')
    vi.stubEnv('PRIVATE_MAIL_URL', 'https://mail.pgdream.cn')
    vi.stubEnv('PRIVATE_MAIL_SUMMARY_TOKEN', 'super-secret-mail-token')

    const longText = '这是一条很长的公开工程随记内容，'.repeat(25)
    const memosPayload = {
      memos: [
        {
          name: 'memos/private-1',
          visibility: 'PRIVATE',
          content: '绝对不能泄露的私密日记',
          createTime: '2026-12-20T05:00:00Z',
        },
        ...Array.from({ length: 7 }, (_, i) => ({
          name: `memos/pub-${i + 1}`,
          visibility: 'PUBLIC',
          content: i === 0 ? `${longText} #工程` : `第 ${i + 1} 条公开随记 #记录`,
          createTime: `2026-12-${String(20 - i).padStart(2, '0')}T08:00:00Z`,
          tags: i === 0 ? ['工程'] : ['记录'],
          location: {
            placeholder: '太原 · 山西大学',
            latitude: 37.801234,
            longitude: 112.589012,
          },
        })),
      ],
    }

    const fetchMock = vi.fn(async (input: string | URL | Request, init?: RequestInit) => {
      const url = typeof input === 'string' ? input : input instanceof URL ? input.toString() : input.url
      if (url.startsWith('https://memos.public.example')) {
        // 严禁携带任何凭证头
        const headers = new Headers(init?.headers)
        expect(headers.get('authorization')).toBeNull()
        expect(headers.get('cookie')).toBeNull()
        return new Response(JSON.stringify(memosPayload), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        })
      }
      return new Response(
        JSON.stringify({
          tag_name: 'v0.3.2',
          name: '金丝楠音乐 v0.3.2',
          published_at: '2026-12-20T01:00:00Z',
          body: '- 优化播放队列',
          html_url: 'https://github.com/PGD618/Golden-Nanmu-Wood-Music/releases/tag/v0.3.2',
          assets: [],
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      )
    })
    vi.stubGlobal('fetch', fetchMock)

    const res = await GET()
    expect(res.status).toBe(200)
    expect(res.headers.get('cache-control')).toBe(
      'public, s-maxage=120, stale-while-revalidate=300'
    )

    const body = (await res.json()) as PublicSiteContextPayload
    expect(body.version).toBe(1)
    expect(Number.isFinite(Date.parse(body.generatedAt))).toBe(true)

    expect(body.routes.map(r => r.path)).toEqual([
      '/',
      '/projects',
      '/notes',
      '/experience',
      '/about',
      '/chat',
    ])

    expect(body.about.path).toBe('/about')
    expect(body.about.highlights.length).toBeGreaterThan(0)
    expect(body.about.links.some(l => l.url === 'https://github.com/PGD618')).toBe(true)

    expect(body.experience.path).toBe('/experience')
    expect(body.experience.summary).toContain('具身智能机器人 FDE（前线部署）实习')
    expect(body.experience.items).toHaveLength(experiences.length)
    const spiritExp = body.experience.items.find(e => e.id === 'spirit-ai')
    expect(spiritExp?.role).toBe('前线部署工程师实习生（FDE）')
    expect(spiritExp?.orgDesc).toBe('具身智能机器人平台 · 商业化交付与技术运营')
    expect(spiritExp?.highlights).toHaveLength(4)

    expect(body.projects).toHaveLength(projects.length)
    const spiritProject = body.projects.find(p => p.id === 'spirit-ai-workflow')
    expect(spiritProject?.path).toBe('/projects?id=spirit-ai-workflow')
    expect(spiritProject?.anchorPath).toBe('/projects#spirit-ai-workflow')
    expect(spiritProject?.subtitle).toBe('FDE · 具身智能交付与技术运营 · 万境千寻（北京）')
    const nanmu = body.projects.find(p => p.id === 'golden-nanmu-music')
    expect(nanmu?.path).toBe('/projects?id=golden-nanmu-music')
    expect(nanmu?.anchorPath).toBe('/projects#golden-nanmu-music')
    expect(nanmu?.latestRelease?.tagName).toBe('v0.3.2')

    const memosProject = body.projects.find(p => p.id === 'memos-custom')
    expect(memosProject?.anchorPath).toBe('/projects#memos-custom')
    expect(memosProject?.basedOn?.map(u => u.name)).toEqual(['usememos/memos'])

    const beecountProject = body.projects.find(p => p.id === 'beecount-custom')
    expect(beecountProject?.anchorPath).toBe('/projects#beecount-custom')
    expect(beecountProject?.basedOn?.map(u => u.name)).toEqual([
      'TNT-Likely/BeeCount',
      'TNT-Likely/BeeCount-Cloud',
    ])
    expect(
      beecountProject?.links.every(l => l.url.startsWith('https://github.com/TNT-Likely/'))
    ).toBe(true)

    const myMailProject = body.projects.find(p => p.id === 'my-mail')
    expect(myMailProject?.anchorPath).toBe('/projects#my-mail')
    expect(myMailProject?.basedOn).toBeUndefined()
    expect(myMailProject?.deploymentNote).toBe('自研私有部署')
    expect(myMailProject?.links).toEqual([])

    // 仅放行 PUBLIC，最多 5 条，且单条摘要已截断，不透经纬度
    expect(body.recentPublicNotes).toHaveLength(5)
    expect(body.recentPublicNotes[0].id).toBe('memos/pub-1')
    expect(Array.from(body.recentPublicNotes[0].excerpt).length).toBeLessThanOrEqual(180)
    expect(body.recentPublicNotes[0].excerpt.endsWith('…')).toBe(true)
    expect(body.recentPublicNotes[0].location).toBe('太原 · 山西大学')
    expect(body.recentPublicNotes[0].publishedAt).toBe('2026-12-20T08:00:00Z')
    expect(body.recentPublicNotes[0].tags).toEqual(['工程'])

    // 开源二创项目的 basedOn 与 links 仅允许白名单公开域名（https://github.com / https://www.pgdream.cn）
    const allowedDerivativeHosts = new Set(['github.com', 'www.pgdream.cn'])
    const derivativeProjects = body.projects.filter(p => p.basedOn && p.basedOn.length > 0)
    expect(derivativeProjects.length).toBeGreaterThanOrEqual(2)
    for (const project of derivativeProjects) {
      for (const upstream of project.basedOn ?? []) {
        const parsed = new URL(upstream.url)
        expect(parsed.protocol).toBe('https:')
        expect(parsed.hostname).toBe('github.com')
      }
      for (const link of project.links) {
        const parsed = new URL(link.url)
        expect(parsed.protocol).toBe('https:')
        expect(allowedDerivativeHosts.has(parsed.hostname)).toBe(true)
      }
    }

    // 序列化整体通用隐私断言：绝不包含非 www 的 pgdream.cn 子域、/admin、PRIVATE_、token、secret 或私密内容
    const serialized = JSON.stringify(body)
    const serializedLower = serialized.toLowerCase()
    const pgdreamSubdomains =
      serialized.match(/[a-z0-9-]+(?:\.[a-z0-9-]+)*\.pgdream\.cn/gi) ?? []
    expect(pgdreamSubdomains.length).toBeGreaterThan(0)
    expect(pgdreamSubdomains.every(host => host.toLowerCase() === 'www.pgdream.cn')).toBe(true)

    expect(serialized).not.toContain('/admin')
    expect(serialized).not.toContain('PRIVATE_')
    expect(serializedLower).not.toContain('token')
    expect(serializedLower).not.toContain('secret')
    expect(serialized).not.toContain('绝对不能泄露的私密日记')
    expect(serialized).not.toContain('beecount.private.example')
    expect(serialized).not.toContain('37.801234')
    // 脱敏红线：绝不泄露内部项目/框架代号
    expect(serializedLower).not.toContain('mozbrain')
    expect(serializedLower).not.toContain('capturex')
    expect(serializedLower).not.toContain('overmind')
  })

  it('当公开 Memos 不可用或未配置时优雅降级为 recentPublicNotes 空数组', async () => {
    vi.stubEnv('PUBLIC_MEMOS_URL', 'https://memos.down.example')
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => {
        throw new Error('ECONNREFUSED')
      })
    )

    const res = await GET()
    expect(res.status).toBe(200)
    const body = (await res.json()) as PublicSiteContextPayload
    expect(body.version).toBe(1)
    expect(body.recentPublicNotes).toEqual([])
    expect(body.projects).toHaveLength(projects.length)
  })
})
