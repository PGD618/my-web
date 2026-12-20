import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { NextRequest } from 'next/server'
import { GET } from './route'
import { ADMIN_SESSION_COOKIE, signSessionToken } from '@/server/auth'

const TEST_SECRET = 'test-secret-key-at-least-32-characters-long!'

function makeReq(cookie?: string) {
  return new NextRequest('https://www.pgdream.cn/api/admin/agent-status', {
    method: 'GET',
    headers: cookie ? { cookie: `${ADMIN_SESSION_COOKIE}=${cookie}` } : {},
  })
}

describe('GET /api/admin/agent-status', () => {
  let ownerCookie: string

  beforeEach(async () => {
    vi.stubEnv('JWT_SECRET', TEST_SECRET)
    vi.stubEnv('AI_AGENT_URL', 'http://127.0.0.1:8000')
    vi.stubEnv('AI_AGENT_SERVICE_TOKEN', 'agent-service-token')
    ownerCookie = await signSessionToken()
  })

  afterEach(() => {
    vi.unstubAllEnvs()
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
  })

  it('未登录访客返回 401', async () => {
    const res = await GET(makeReq())
    expect(res.status).toBe(401)
  })

  it('上游返回健康状态时归一化返回 LanceDB / FTS5 / MemOS 与 MCP 列表', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(
        new Response(
          JSON.stringify({
            lancedb: { ok: true, chunks: 320 },
            fts5: { ok: true },
            memos: { ok: true, count: 48 },
            mcp_servers: [
              { name: 'BeeCount', connected: true, tool_count: 6 },
              { name: 'Memos', connected: true, tool_count: 4 },
            ],
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        )
      )
    )

    const res = await GET(makeReq(ownerCookie))
    expect(res.status).toBe(200)
    expect(await res.json()).toEqual({
      online: true,
      supported: true,
      lancedb: 'healthy',
      fts5: 'healthy',
      memos: 'healthy',
      ragChunks: 320,
      memoryCount: 48,
      mcpServers: [
        { name: 'BeeCount', connected: true, toolCount: 6 },
        { name: 'Memos', connected: true, toolCount: 4 },
      ],
      lastSyncAt: null,
    })
  })

  it('精准兼容 my-web-agent /admin/status 返回的 checks 与 configured 契约', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(
        new Response(
          JSON.stringify({
            status: 'ok',
            rag_chunks: 184,
            memos_count: 12,
            catalog_source: 'remote',
            mcp_servers: [
              { name: 'beecount', configured: true, allow_writes: false },
              { name: 'memos', configured: false, allow_writes: false },
            ],
            checks: { lancedb: 'ok', fts5: 'ok', memos: 'ok' },
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        )
      )
    )

    const res = await GET(makeReq(ownerCookie))
    expect(res.status).toBe(200)
    expect(await res.json()).toEqual({
      online: true,
      supported: true,
      lancedb: 'healthy',
      fts5: 'healthy',
      memos: 'healthy',
      ragChunks: 184,
      memoryCount: null,
      mcpServers: [
        { name: 'beecount', connected: true, toolCount: null },
        { name: 'memos', connected: false, toolCount: null },
      ],
      lastSyncAt: null,
    })
  })

  it('Agent 返回 404 或离线时优雅降级不抛错', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response('Not Found', { status: 404 })))
    const res404 = await GET(makeReq(ownerCookie))
    expect(res404.status).toBe(200)
    expect(await res404.json()).toMatchObject({ online: true, supported: false })

    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('ECONNREFUSED')))
    const resDown = await GET(makeReq(ownerCookie))
    expect(resDown.status).toBe(200)
    expect(await resDown.json()).toMatchObject({ online: false, supported: false })
  })
})
