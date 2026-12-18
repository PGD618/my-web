import { describe, it, expect } from 'vitest'
import { ADMIN_ROUTES, filterQuerySearch, matchAdminRoute } from './adminRoutes'

describe('matchAdminRoute', () => {
  it('白名单里的每一项都能匹配上', () => {
    for (const route of ADMIN_ROUTES) {
      const segments = route.pattern.split('/').map(p => (p === ':id' ? 'abc-123' : p))
      const result = matchAdminRoute(route.method, segments)
      expect(result?.route).toBe(route)
    }
  })

  it('静态路径映射到 /admin 下的同名路径', () => {
    expect(matchAdminRoute('GET', ['memories'])?.agentPath).toBe('/admin/memories')
    expect(matchAdminRoute('GET', ['memories', 'narrative'])?.agentPath).toBe('/admin/memories/narrative')
    expect(matchAdminRoute('POST', ['memories', 'feedback'])?.agentPath).toBe('/admin/memories/feedback')
  })

  it('带合法 id 的路径对特殊安全字符做单次 encodeURIComponent', () => {
    expect(matchAdminRoute('DELETE', ['memories', 'mem:abc-123_4.5'])?.agentPath).toBe(
      '/admin/memories/mem%3Aabc-123_4.5'
    )
    expect(matchAdminRoute('DELETE', ['memories', 'mem%3Aabc-123'])?.agentPath).toBe(
      '/admin/memories/mem%3Aabc-123'
    )
  })

  it('拦截路径穿越、斜杠与非法编码 id', () => {
    expect(matchAdminRoute('DELETE', ['memories', '..'])).toBeNull()
    expect(matchAdminRoute('DELETE', ['memories', '.'])).toBeNull()
    expect(matchAdminRoute('DELETE', ['memories', '%2e%2e'])).toBeNull()
    expect(matchAdminRoute('DELETE', ['memories', 'a/b'])).toBeNull()
    expect(matchAdminRoute('DELETE', ['memories', 'a%2Fb'])).toBeNull()
    expect(matchAdminRoute('DELETE', ['memories', '%E0%A4%A'])).toBeNull()
    expect(matchAdminRoute('DELETE', ['memories', ''])).toBeNull()
  })

  it('方法不对或不在白名单里的路径返回 null', () => {
    expect(matchAdminRoute('POST', ['memories'])).toBeNull()
    expect(matchAdminRoute('PUT', ['memories', 'x'])).toBeNull()
    expect(matchAdminRoute('GET', ['memories', 'feedback'])).toBeNull()
    expect(matchAdminRoute('GET', ['pending-observations'])).toBeNull()
    expect(matchAdminRoute('GET', [])).toBeNull()
  })
})

describe('filterQuerySearch', () => {
  it('仅透传白名单声明的查询参数', () => {
    const params = new URLSearchParams('refresh=true&evil=1&debug=1')
    expect(filterQuerySearch(params, ['refresh'])).toBe('?refresh=true')
    expect(filterQuerySearch(params, undefined)).toBe('')
    expect(filterQuerySearch(params, [])).toBe('')
  })
})
