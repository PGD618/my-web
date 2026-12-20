import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  buildSameOriginUrl,
  extractVersionFromPayload,
  getPrivateAppViews,
  getPrivateApps,
  isReachableStatus,
  probePrivateAppInfo,
} from './privateApps'

describe('privateApps', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
  })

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

  it('buildSameOriginUrl 保留子路径前缀，并拒绝跨源与路径穿越', () => {
    expect(buildSameOriginUrl('https://example.com/memos', '/api/instance/profile')).toBe(
      'https://example.com/memos/api/instance/profile'
    )
    expect(buildSameOriginUrl('https://example.com/memos/', 'healthz')).toBe(
      'https://example.com/memos/healthz'
    )
    expect(buildSameOriginUrl('https://memos.example.com', '/api/instance/profile')).toBe(
      'https://memos.example.com/api/instance/profile'
    )
    expect(buildSameOriginUrl('https://example.com/memos', '//evil.example/x')).toBeNull()
    expect(buildSameOriginUrl('https://example.com/memos', 'https://evil.example/x')).toBeNull()
    expect(buildSameOriginUrl('https://example.com/memos', '/../../etc/passwd')).toBeNull()
  })

  it('仅将 2xx/3xx/401/403 判定为在线，拒绝将 400/404/405/429/500 误判为在线', async () => {
    expect(isReachableStatus(200)).toBe(true)
    expect(isReachableStatus(302)).toBe(true)
    expect(isReachableStatus(401)).toBe(true)
    expect(isReachableStatus(403)).toBe(true)
    expect(isReachableStatus(400)).toBe(false)
    expect(isReachableStatus(404)).toBe(false)
    expect(isReachableStatus(405)).toBe(false)
    expect(isReachableStatus(429)).toBe(false)
    expect(isReachableStatus(502)).toBe(false)

    vi.stubGlobal(
      'fetch',
      vi.fn(async () => new Response('Method Not Allowed', { status: 405 }))
    )

    const result = await probePrivateAppInfo({
      id: 'memos',
      name: 'Memos',
      subtitle: 'Timeline',
      description: '',
      url: 'https://example.com/memos',
      icon: 'memo',
      accent: 'emerald',
      versionPath: '/api/instance/profile',
    })
    expect(result.status).toBe('offline')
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
