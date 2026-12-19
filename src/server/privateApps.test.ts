import { describe, expect, it } from 'vitest'
import { extractVersionFromPayload, getPrivateAppViews, getPrivateApps } from './privateApps'

describe('privateApps', () => {
  it('默认包含 Memos 与 BeeCount，未配置环境变量时 url 为 null', () => {
    const apps = getPrivateAppViews({})
    expect(apps.map(a => a.id)).toEqual(['memos', 'beecount'])
    expect(apps[0].url).toBeNull()
    expect(apps[1].url).toBeNull()
  })

  it('校验并规范化合法的 http/https 地址，拒绝非法协议', () => {
    const apps = getPrivateAppViews({
      PRIVATE_MEMOS_URL: 'https://memos.example.com/',
      PRIVATE_BEECOUNT_URL: 'javascript:alert(1)',
    })
    expect(apps[0].url).toBe('https://memos.example.com')
    expect(apps[1].url).toBeNull()
  })

  it('支持通过 PRIVATE_APPS_JSON 扩展自定义私人应用并按 id 去重', () => {
    const apps = getPrivateApps({
      PRIVATE_MEMOS_URL: 'https://memos.example.com',
      PRIVATE_APPS_JSON: JSON.stringify([
        { id: 'memos', name: 'Duplicate', url: 'https://evil.example.com' },
        {
          id: 'nas',
          name: 'Home NAS',
          subtitle: 'Storage',
          description: '文件与备份',
          url: 'https://nas.example.com/',
          icon: 'tool',
          accent: 'violet',
          healthPath: '/status',
        },
      ]),
    })
    expect(apps.map(a => a.id)).toEqual(['memos', 'beecount', 'nas'])
    expect(apps[0].url).toBe('https://memos.example.com')
    expect(apps[2].url).toBe('https://nas.example.com')
    expect(apps[2].healthPath).toBe('/status')
  })

  it('PRIVATE_APPS_JSON 格式非法时安全降级，不影响内置项', () => {
    const apps = getPrivateApps({
      PRIVATE_APPS_JSON: '{invalid-json',
    })
    expect(apps.map(a => a.id)).toEqual(['memos', 'beecount'])
    expect(apps[0].versionPath).toBe('/api/instance/profile')
    expect(apps[1].versionPath).toBe('/api/v1/version')
  })

  it('从 Memos 与 BeeCount 版本接口 JSON 正确提取版本号与附加元信息', () => {
    expect(
      extractVersionFromPayload({
        version: '26.12.19-dev.6afc0b7',
        commit: '6afc0b7',
      })
    ).toEqual({
      version: 'v26.12.19-dev.6afc0b7',
      meta: null,
    })

    expect(
      extractVersionFromPayload({
        name: 'BeeCount Cloud',
        version: 'custom-e85023d',
        recommended_app_version: '4.1.0',
      })
    ).toEqual({
      version: 'custom-e85023d',
      meta: 'App v4.1.0',
    })
  })
})
