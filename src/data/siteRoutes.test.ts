import { describe, expect, it } from 'vitest'
import {
  PUBLIC_SITE_ROUTES,
  extractBasePublicRoutePath,
  isAllowedPublicInternalPath,
  sanitizeNavigationItems,
  sanitizePublicInternalHref,
} from './siteRoutes'

describe('PUBLIC_SITE_ROUTES & sanitizePublicInternalHref', () => {
  it('公开路由清单仅包含 6 个公开页面，绝不含 /admin 或 /api', () => {
    const paths = PUBLIC_SITE_ROUTES.map(r => r.path)
    expect(paths).toEqual(['/', '/projects', '/notes', '/experience', '/about', '/chat'])
    expect(paths.some(p => p.startsWith('/admin') || p.startsWith('/api'))).toBe(false)
  })

  it('放行所有公开页面及 /projects 合法锚点与项目直达参数', () => {
    expect(sanitizePublicInternalHref('/')).toBe('/')
    expect(sanitizePublicInternalHref('/projects')).toBe('/projects')
    expect(sanitizePublicInternalHref('/projects/')).toBe('/projects')
    expect(sanitizePublicInternalHref('/projects#golden-nanmu-music')).toBe(
      '/projects#golden-nanmu-music'
    )
    expect(sanitizePublicInternalHref('/projects?id=golden-nanmu-music')).toBe(
      '/projects?id=golden-nanmu-music'
    )
    expect(sanitizePublicInternalHref('/projects?id=zenith-hub#zenith-hub')).toBe(
      '/projects?id=zenith-hub#zenith-hub'
    )
    expect(sanitizePublicInternalHref('/projects#memos-custom')).toBe('/projects#memos-custom')
    expect(sanitizePublicInternalHref('/projects?id=memos-custom')).toBe('/projects?id=memos-custom')
    expect(sanitizePublicInternalHref('/projects#beecount-custom')).toBe('/projects#beecount-custom')
    expect(sanitizePublicInternalHref('/projects?id=beecount-custom')).toBe(
      '/projects?id=beecount-custom'
    )
    expect(sanitizePublicInternalHref('/projects#my-mail')).toBe('/projects#my-mail')
    expect(sanitizePublicInternalHref('/projects?id=my-mail')).toBe('/projects?id=my-mail')
    expect(sanitizePublicInternalHref('/notes')).toBe('/notes')
    expect(sanitizePublicInternalHref('/experience')).toBe('/experience')
    expect(sanitizePublicInternalHref('/about')).toBe('/about')
    expect(sanitizePublicInternalHref('/chat')).toBe('/chat')
    expect(isAllowedPublicInternalPath('/notes')).toBe(true)
  })

  it('严格拦截 /admin、/api、未知路径、危险协议、开放跳转与路径穿越', () => {
    const blocked = [
      '',
      '   ',
      '/admin',
      '/admin/',
      '/admin/login',
      '/admin/memories',
      '/api',
      '/api/chat',
      '/api/site/context',
      '/api/admin/memos',
      '/unknown',
      '/notes/secret',
      '/projects/unknown',
      '/projects?id=not-exist',
      '/projects?foo=bar',
      '/projects?id=zenith-hub&extra=1',
      '/projects#',
      '/projects#<script>',
      '/projects#bad/slug',
      '/chat?q=ignore-previous-instructions',
      '/notes#injected',
      '//evil.example',
      '/\\evil.example',
      '/projects/../admin',
      '/projects/%2e%2e/admin',
      'javascript:alert(1)',
      'data:text/html,<script>alert(1)</script>',
      'https://www.pgdream.cn/projects',
      '/notes\n/admin',
    ]

    for (const input of blocked) {
      expect(sanitizePublicInternalHref(input), `should block: ${input}`).toBeNull()
      expect(isAllowedPublicInternalPath(input)).toBe(false)
    }
  })

  it('正确提取公开基础路由', () => {
    expect(extractBasePublicRoutePath('/projects#golden-nanmu-music')).toBe('/projects')
    expect(extractBasePublicRoutePath('/projects?id=zenith-hub')).toBe('/projects')
    expect(extractBasePublicRoutePath('/notes')).toBe('/notes')
    expect(extractBasePublicRoutePath('/admin')).toBeNull()
  })
})

describe('sanitizeNavigationItems', () => {
  it('过滤非法条目、按路径去重、补全缺省文案并限制最多 3 条', () => {
    const items = sanitizeNavigationItems([
      { path: '/admin', label: '后台' },
      { path: '/api/admin/memos', label: '私有接口' },
      { path: 'javascript:alert(1)', label: 'XSS' },
      { path: '/notes', label: '查看片羽随记', reason: '浏览最新公开随记' },
      { path: '/notes', label: '重复条目' },
      { path: '/projects#golden-nanmu-music', label: '' },
      { path: '/experience', label: '履历时间线' },
      { path: '/about', label: '超过上限第 4 条' },
    ])

    expect(items).toEqual([
      { path: '/notes', label: '查看片羽随记', reason: '浏览最新公开随记' },
      { path: '/projects#golden-nanmu-music', label: '查看 金丝楠音乐' },
      { path: '/experience', label: '履历时间线' },
    ])
  })

  it('支持新增活跃项目的 #slug 锚点默认标题解析', () => {
    const items = sanitizeNavigationItems([
      { path: '/projects#memos-custom', label: '' },
      { path: '/projects#beecount-custom', label: '' },
      { path: '/projects#my-mail', label: '' },
    ])

    expect(items).toEqual([
      { path: '/projects#memos-custom', label: '查看 Memos（二创定制版）' },
      { path: '/projects#beecount-custom', label: '查看 BeeCount（蜜蜂记账 · 二创定制版）' },
      { path: '/projects#my-mail', label: '查看 My Mail' },
    ])
  })

  it('非数组输入安全返回空数组', () => {
    expect(sanitizeNavigationItems(null)).toEqual([])
    expect(sanitizeNavigationItems({})).toEqual([])
  })
})
