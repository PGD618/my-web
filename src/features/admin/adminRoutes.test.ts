import { describe, it, expect } from 'vitest'
import { ADMIN_ROUTES, matchAdminRoute } from './adminRoutes'

describe('matchAdminRoute', () => {
  it('白名单里的每一项都能匹配上', () => {
    for (const route of ADMIN_ROUTES) {
      const segments = route.pattern.split('/').map(p => (p === ':id' ? 'abc' : p))
      const result = matchAdminRoute(route.method, segments)
      expect(result?.route).toBe(route)
    }
  })

  it('静态路径映射到 /admin 下的同名路径', () => {
    expect(matchAdminRoute('GET', ['memories'])?.agentPath).toBe('/admin/memories')
    expect(matchAdminRoute('GET', ['memories', 'narrative'])?.agentPath).toBe('/admin/memories/narrative')
    expect(matchAdminRoute('POST', ['memories', 'feedback'])?.agentPath).toBe('/admin/memories/feedback')
  })

  it('带 id 的路径对 id 做 encodeURIComponent', () => {
    expect(matchAdminRoute('DELETE', ['memories', 'a/b c'])?.agentPath).toBe('/admin/memories/a%2Fb%20c')
    // Next 传进来的段如果已经是编码过的，也不会被二次编码
    expect(matchAdminRoute('DELETE', ['memories', 'a%2Fb%20c'])?.agentPath).toBe('/admin/memories/a%2Fb%20c')
  })

  it('方法不对返回 null', () => {
    expect(matchAdminRoute('POST', ['memories'])).toBeNull()
    expect(matchAdminRoute('PUT', ['memories', 'x'])).toBeNull()
    expect(matchAdminRoute('GET', ['memories', 'feedback'])).toBeNull()
  })

  it('不在名单里的路径返回 null', () => {
    expect(matchAdminRoute('GET', ['pending-observations'])).toBeNull()
    expect(matchAdminRoute('GET', ['autobiography'])).toBeNull()
    expect(matchAdminRoute('GET', [])).toBeNull()
  })

  it('id 段为空时不匹配', () => {
    expect(matchAdminRoute('DELETE', ['memories', ''])).toBeNull()
  })
})
