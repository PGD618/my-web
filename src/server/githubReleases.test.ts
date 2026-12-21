import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  clearReleasesCache,
  detectAssetPlatform,
  formatAssetLabel,
  getActiveProjectReleases,
  parseReleaseNotes,
  parseReleasesAtom,
  summarizeReleaseBody,
} from './githubReleases'
import { getProjectById, projects } from '@/data/projects'

describe('githubReleases helpers', () => {
  afterEach(() => {
    clearReleasesCache()
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
  })

  it('正确识别 Windows / macOS / Linux 安装包平台并过滤内部更新包', () => {
    expect(detectAssetPlatform('_0.3.0_x64-setup.exe')).toBe('Windows')
    expect(detectAssetPlatform('_0.3.0_x64_zh-CN.msi')).toBe('Windows')
    expect(detectAssetPlatform('_0.3.0_aarch64.dmg')).toBe('macOS')
    expect(detectAssetPlatform('_0.3.0_x64.dmg')).toBe('macOS')
    expect(detectAssetPlatform('_aarch64.app.tar.gz')).toBe('Other')
    expect(detectAssetPlatform('golden-nanmu-wood-music_0.3.0_amd64.deb')).toBe('Linux')
    expect(detectAssetPlatform('golden-nanmu-wood-music_0.3.0_amd64.AppImage')).toBe('Linux')

    expect(formatAssetLabel('_0.3.0_aarch64.dmg', 'macOS')).toBe('macOS (Apple Silicon)')
    expect(formatAssetLabel('_0.3.0_x64.dmg', 'macOS')).toBe('macOS (Intel)')
    expect(formatAssetLabel('_0.3.0_x64-setup.exe', 'Windows')).toBe('Windows (.exe)')
  })

  it('解析 Release 更新要点并过滤安装包模板尾注', () => {
    const body = [
      '## 金丝楠音乐 v0.3.0',
      '',
      '### ✨ 新增功能',
      '- **深浅双主题一键切换**：新增宣纸暖木浅色主题',
      '- **真实无损音频规格解析**：读取采样率与位深',
      '',
      '---',
      '### 📦 安装包说明',
      '- Windows: .exe',
    ].join('\n')

    const parsed = parseReleaseNotes(body)
    expect(parsed.highlights).toEqual([
      '深浅双主题一键切换：新增宣纸暖木浅色主题',
      '真实无损音频规格解析：读取采样率与位深',
    ])
    expect(parsed.summary).toBe('深浅双主题一键切换 · 真实无损音频规格解析')
    expect(summarizeReleaseBody('', 'fallback')).toBe('fallback')
  })

  it('在 api.github.com 限流时能从 releases.atom 准确解析最新版本，跳过 pre-release 且处理标题内嵌 HTML 标签', () => {
    const atomXml = `<?xml version="1.0" encoding="UTF-8"?>
<feed xmlns="http://www.w3.org/2005/Atom">
  <entry>
    <id>tag:github.com,2008:Repository/1187917994/v0.4.0-beta.1</id>
    <updated>2026-12-20T08:00:00Z</updated>
    <link rel="alternate" type="text/html" href="https://github.com/PGD618/Golden-Nanmu-Wood-Music/releases/tag/v0.4.0-beta.1"/>
    <title>金丝楠音乐 v0.4.0-beta.1</title>
    <content type="html">&lt;ul&gt;&lt;li&gt;Beta testing&lt;/li&gt;&lt;/ul&gt;</content>
  </entry>
  <entry>
    <id>tag:github.com,2008:Repository/1187917994/v0.3.1</id>
    <updated>2026-12-19T08:32:17Z</updated>
    <link rel="alternate" type="text/html" href="https://github.com/PGD618/Golden-Nanmu-Wood-Music/releases/tag/v0.3.1"/>
    <title>金丝楠音乐 v0.3.1</title>
    <content type="html">&lt;h2&gt;金丝楠音乐 v0.3.1&lt;/h2&gt;
&lt;ul&gt;
&lt;li&gt;&lt;strong&gt;修复后台全局快捷键延迟&lt;/strong&gt;：改为基于真实时钟调度&lt;/li&gt;
&lt;li&gt;&lt;strong&gt;修复后台切歌静音问题&lt;/strong&gt;：确保托盘连续播放稳定有声&lt;/li&gt;
&lt;/ul&gt;
&lt;h3&gt;&lt;a class="anchor" href="#assets"&gt;&lt;/a&gt;&lt;g-emoji&gt;📦&lt;/g-emoji&gt; 安装包说明&lt;/h3&gt;
&lt;ul&gt;&lt;li&gt;Windows: exe&lt;/li&gt;&lt;/ul&gt;</content>
  </entry>
</feed>`

    const parsed = parseReleasesAtom(atomXml, 'PGD618/Golden-Nanmu-Wood-Music')
    expect(parsed?.tagName).toBe('v0.3.1')
    expect(parsed?.name).toBe('金丝楠音乐 v0.3.1')
    expect(parsed?.publishedAt).toBe('2026-12-19')
    expect(parsed?.summary).toBe('修复后台全局快捷键延迟 · 修复后台切歌静音问题')
    expect(parsed?.highlights).toEqual([
      '修复后台全局快捷键延迟：改为基于真实时钟调度',
      '修复后台切歌静音问题：确保托盘连续播放稳定有声',
    ])
  })

  it('并发调用 getActiveProjectReleases 时通过 singleflight 去重，且不轮询无 Release 的 zenith-hub', async () => {
    const fetchMock = vi.fn(async (input: string | URL) => {
      const url = String(input)
      expect(url).not.toContain('PGD618/my-web')
      await new Promise(resolve => setTimeout(resolve, 15))
      return new Response(
        JSON.stringify({
          tag_name: 'v0.3.1',
          name: '金丝楠音乐 v0.3.1',
          published_at: '2026-12-19T08:32:17Z',
          body: '- **修复后台切歌静音问题**：持续稳定播放',
          html_url: 'https://github.com/PGD618/Golden-Nanmu-Wood-Music/releases/tag/v0.3.1',
          assets: [],
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      )
    })
    vi.stubGlobal('fetch', fetchMock)

    const [r1, r2, r3] = await Promise.all([
      getActiveProjectReleases(10_000),
      getActiveProjectReleases(10_000),
      getActiveProjectReleases(10_000),
    ])

    expect(fetchMock).toHaveBeenCalledTimes(1)
    expect(r1['golden-nanmu-music']?.tagName).toBe('v0.3.1')
    expect(r2).toEqual(r1)
    expect(r3).toEqual(r1)
  })
})

describe('projects catalog maintenance state', () => {
  it('区分维护中与不再维护项目，zenith-hub 不再挂无效 release 轮询，金丝楠兜底版本已对齐 v0.3.1', () => {
    const nanmu = getProjectById('golden-nanmu-music')
    expect(nanmu?.maintenance).toBe('active')
    expect(nanmu?.description).not.toMatch(/v0\.\d+\.\d+/)
    expect(nanmu?.fallbackRelease?.tagName).toBe('v0.3.1')

    const zenith = getProjectById('zenith-hub')
    expect(zenith?.maintenance).toBe('active')
    expect(zenith?.githubRepo).toBeUndefined()

    expect(getProjectById('spirit-ai-workflow')?.maintenance).toBe('active')
    expect(getProjectById('my-mail')?.maintenance).toBe('active')
    expect(getProjectById('my-mail')?.githubRepo).toBeUndefined()
    expect(getProjectById('my-mail')?.basedOn).toBeUndefined()
    expect(getProjectById('memos-custom')?.maintenance).toBe('active')
    expect(getProjectById('memos-custom')?.githubRepo).toBeUndefined()
    expect(getProjectById('memos-custom')?.basedOn?.map(u => u.name)).toEqual(['usememos/memos'])
    expect(getProjectById('beecount-custom')?.maintenance).toBe('active')
    expect(getProjectById('beecount-custom')?.githubRepo).toBeUndefined()
    expect(getProjectById('beecount-custom')?.basedOn?.map(u => u.name)).toEqual([
      'TNT-Likely/BeeCount',
      'TNT-Likely/BeeCount-Cloud',
    ])
    expect(getProjectById('pp-diary')?.maintenance).toBe('archived')
    expect(getProjectById('aitourjin')?.maintenance).toBe('archived')
    expect(getProjectById('sxu-cnta')?.maintenance).toBe('archived')
    expect(getProjectById('noumi-server')?.maintenance).toBe('archived')

    const homeFeatured = projects.filter(p => p.homeFeatured)
    expect(homeFeatured.every(p => p.maintenance === 'active')).toBe(true)
    expect(homeFeatured.map(p => p.id)).toContain('golden-nanmu-music')
  })
})
