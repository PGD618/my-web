import { afterEach, describe, expect, it, vi } from 'vitest'
import { GET } from './route'
import { clearReleasesCache } from '@/server/githubReleases'
import { projects } from '@/data/projects'

describe('GET /api/projects/catalog', () => {
  afterEach(() => {
    clearReleasesCache()
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
  })

  it('返回权威公开项目清单及维护中项目的最新 Release 元数据，并剥离不可序列化字段', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () =>
        new Response(
          JSON.stringify({
            tag_name: 'v0.3.2',
            name: '金丝楠音乐 v0.3.2',
            published_at: '2026-12-20T01:00:00Z',
            body: '- **优化播放队列**：更低内存占用',
            html_url: 'https://github.com/PGD618/Golden-Nanmu-Wood-Music/releases/tag/v0.3.2',
            assets: [],
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        )
      )
    )

    const res = await GET()
    expect(res.status).toBe(200)
    expect(res.headers.get('cache-control')).toContain('s-maxage=60')

    const body = (await res.json()) as {
      siteUrl: string
      generatedAt: string
      projects: Array<{
        id: string
        maintenance: string
        path: string
        url: string
        links: Array<{ label: string; url: string }>
        release: { tagName: string } | null
      }>
    }

    expect(body.siteUrl).toBe('https://www.pgdream.cn')
    expect(Number.isFinite(Date.parse(body.generatedAt))).toBe(true)
    expect(body.projects).toHaveLength(projects.length)

    const nanmu = body.projects.find(p => p.id === 'golden-nanmu-music')
    expect(nanmu?.release?.tagName).toBe('v0.3.2')
    expect(nanmu?.path).toBe('/projects?id=golden-nanmu-music')
    expect(nanmu?.url).toBe('https://www.pgdream.cn/projects?id=golden-nanmu-music')
    expect(nanmu?.links.every(l => typeof l.label === 'string' && typeof l.url === 'string')).toBe(
      true
    )

    const archived = body.projects.find(p => p.id === 'pp-diary')
    expect(archived?.maintenance).toBe('archived')
    expect(archived?.release).toBeNull()
  })
})
