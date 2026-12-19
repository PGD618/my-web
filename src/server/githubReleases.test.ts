import { describe, expect, it } from 'vitest'
import {
  detectAssetPlatform,
  formatAssetLabel,
  parseReleaseNotes,
  summarizeReleaseBody,
} from './githubReleases'
import { getProjectById, projects } from '@/data/projects'

describe('githubReleases helpers', () => {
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
})

describe('projects catalog maintenance state', () => {
  it('区分维护中与不再维护项目，并避免在静态简介中写死旧版本号', () => {
    const nanmu = getProjectById('golden-nanmu-music')
    expect(nanmu?.maintenance).toBe('active')
    expect(nanmu?.description).not.toMatch(/v0\.\d+\.\d+/)

    expect(getProjectById('zenith-hub')?.maintenance).toBe('active')
    expect(getProjectById('spirit-ai-workflow')?.maintenance).toBe('active')
    expect(getProjectById('pp-diary')?.maintenance).toBe('archived')
    expect(getProjectById('aitourjin')?.maintenance).toBe('archived')
    expect(getProjectById('sxu-cnta')?.maintenance).toBe('archived')
    expect(getProjectById('noumi-server')?.maintenance).toBe('archived')

    const homeFeatured = projects.filter(p => p.homeFeatured)
    expect(homeFeatured.every(p => p.maintenance === 'active')).toBe(true)
    expect(homeFeatured.map(p => p.id)).toContain('golden-nanmu-music')
  })
})
