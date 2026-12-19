import { describe, expect, it } from 'vitest'
import { detectAssetPlatform, summarizeReleaseBody } from './githubReleases'
import { getProjectById, projects } from '@/data/projects'

describe('githubReleases helpers', () => {
  it('正确识别 Windows / macOS / Linux 安装包平台', () => {
    expect(detectAssetPlatform('_0.2.2_x64-setup.exe')).toBe('Windows')
    expect(detectAssetPlatform('_0.2.2_x64_zh-CN.msi')).toBe('Windows')
    expect(detectAssetPlatform('_0.2.2_x64.dmg')).toBe('macOS')
    expect(detectAssetPlatform('golden-nanmu-wood-music_0.2.2_amd64.deb')).toBe('Linux')
    expect(detectAssetPlatform('golden-nanmu-wood-music_0.2.2_amd64.AppImage')).toBe('Linux')
    expect(detectAssetPlatform('checksums.txt')).toBe('Other')
  })

  it('清洗并截断 Release 说明文本', () => {
    const body = '## 更新内容\n- **新增** 逐字扫色\n- 适配 Wayland'
    expect(summarizeReleaseBody(body, 'fallback')).toBe('更新内容 · 新增 逐字扫色 · 适配 Wayland')
    expect(summarizeReleaseBody('', 'fallback')).toBe('fallback')
  })
})

describe('projects catalog maintenance state', () => {
  it('区分维护中与不再维护项目，并支持按 id 检索', () => {
    expect(getProjectById('golden-nanmu-music')?.maintenance).toBe('active')
    expect(getProjectById('zenith-hub')?.maintenance).toBe('active')
    expect(getProjectById('spirit-ai-workflow')?.maintenance).toBe('active')

    expect(getProjectById('pp-diary')?.maintenance).toBe('archived')
    expect(getProjectById('aitourjin')?.maintenance).toBe('archived')
    expect(getProjectById('sxu-cnta')?.maintenance).toBe('archived')
    expect(getProjectById('noumi-server')?.maintenance).toBe('archived')

    // 首页精选只展示仍在积极维护/进行中的项目
    const homeFeatured = projects.filter(p => p.homeFeatured)
    expect(homeFeatured.every(p => p.maintenance === 'active')).toBe(true)
    expect(homeFeatured.map(p => p.id)).toContain('golden-nanmu-music')
  })
})
