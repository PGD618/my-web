import { NextRequest, NextResponse } from 'next/server'
import { getRole } from '@/server/auth'
import { proxyToAgent } from '@/server/adminProxy'
import type {
  AgentMcpServerStatus,
  AgentStatusView,
  HealthState,
} from '@/features/admin/types'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

const NO_STORE_HEADERS = {
  'Cache-Control': 'no-store',
} as const

function parseHealthState(value: unknown): HealthState {
  if (typeof value === 'boolean') return value ? 'healthy' : 'degraded'
  if (typeof value === 'string') {
    const lower = value.trim().toLowerCase()
    if (['ok', 'healthy', 'online', 'ready', 'up', 'connected', 'enabled'].includes(lower)) {
      return 'healthy'
    }
    if (['error', 'degraded', 'offline', 'down', 'failed', 'disabled', 'unavailable'].includes(lower)) {
      return 'degraded'
    }
  }
  if (value && typeof value === 'object' && !Array.isArray(value)) {
    const obj = value as Record<string, unknown>
    if (typeof obj.ok === 'boolean') return obj.ok ? 'healthy' : 'degraded'
    if (typeof obj.healthy === 'boolean') return obj.healthy ? 'healthy' : 'degraded'
    if (typeof obj.available === 'boolean') return obj.available ? 'healthy' : 'degraded'
    if (typeof obj.connected === 'boolean') return obj.connected ? 'healthy' : 'degraded'
    if (typeof obj.status === 'string') return parseHealthState(obj.status)
  }
  return 'unknown'
}

function parseOptionalInt(value: unknown): number | null {
  if (typeof value === 'number' && Number.isFinite(value) && value >= 0) {
    return Math.round(value)
  }
  return null
}

function parseMcpServers(raw: Record<string, unknown>): AgentMcpServerStatus[] {
  const candidate =
    raw.mcp_servers ??
    raw.mcpServers ??
    raw.mcp ??
    (raw.tools && typeof raw.tools === 'object'
      ? (raw.tools as Record<string, unknown>).mcp_servers
      : undefined)

  if (Array.isArray(candidate)) {
    return candidate
      .filter((item): item is Record<string, unknown> => Boolean(item) && typeof item === 'object')
      .map(item => {
        const name =
          typeof item.name === 'string' && item.name.trim()
            ? item.name.trim()
            : typeof item.id === 'string'
              ? item.id.trim()
              : 'MCP'
        const state = parseHealthState(
          item.connected ?? item.configured ?? item.ok ?? item.status
        )
        return {
          name,
          connected: state === 'healthy',
          toolCount: parseOptionalInt(item.tool_count ?? item.toolCount ?? item.tools_count),
        }
      })
  }

  if (candidate && typeof candidate === 'object') {
    return Object.entries(candidate as Record<string, unknown>).map(([key, val]) => {
      const obj = val && typeof val === 'object' ? (val as Record<string, unknown>) : null
      const state = parseHealthState(obj ? (obj.connected ?? obj.ok ?? obj.status) : val)
      return {
        name: key,
        connected: state === 'healthy',
        toolCount: obj ? parseOptionalInt(obj.tool_count ?? obj.toolCount ?? obj.tools_count) : null,
      }
    })
  }

  return []
}

function normalizeAgentStatus(payload: unknown): AgentStatusView {
  const raw =
    payload && typeof payload === 'object' && !Array.isArray(payload)
      ? (payload as Record<string, unknown>)
      : {}

  const checks =
    raw.checks && typeof raw.checks === 'object'
      ? (raw.checks as Record<string, unknown>)
      : {}
  const components =
    raw.components && typeof raw.components === 'object'
      ? (raw.components as Record<string, unknown>)
      : {}
  const stores =
    raw.stores && typeof raw.stores === 'object'
      ? (raw.stores as Record<string, unknown>)
      : {}
  const rag =
    raw.rag && typeof raw.rag === 'object'
      ? (raw.rag as Record<string, unknown>)
      : {}
  const memory =
    raw.memory && typeof raw.memory === 'object'
      ? (raw.memory as Record<string, unknown>)
      : {}

  const lancedbRaw = raw.lancedb ?? checks.lancedb ?? components.lancedb ?? stores.lancedb ?? rag.lancedb
  const fts5Raw = raw.fts5 ?? checks.fts5 ?? components.fts5 ?? stores.fts5 ?? rag.fts5
  const memosRaw = raw.memos ?? checks.memos ?? raw.memos_ok ?? components.memos ?? memory.memos ?? raw.memory

  const ragChunks =
    parseOptionalInt(raw.rag_chunks) ??
    parseOptionalInt(raw.ragChunks) ??
    parseOptionalInt(raw.chunk_count) ??
    parseOptionalInt(rag.chunks) ??
    parseOptionalInt(rag.chunk_count) ??
    (lancedbRaw && typeof lancedbRaw === 'object'
      ? parseOptionalInt(
          (lancedbRaw as Record<string, unknown>).chunks ??
            (lancedbRaw as Record<string, unknown>).chunk_count ??
            (lancedbRaw as Record<string, unknown>).count
        )
      : null)

  // 注意：my-web-agent 返回的 memos_count 是同步到 RAG 的 Memos 随记篇数，
  // 不等同于 MemOS 长期记忆总数（记忆总数以 memory_count 或 /api/admin/memories 为准）。
  const memoryCount =
    parseOptionalInt(raw.memory_count) ??
    parseOptionalInt(raw.memoryCount) ??
    parseOptionalInt(memory.count) ??
    (memosRaw && typeof memosRaw === 'object'
      ? parseOptionalInt(
          (memosRaw as Record<string, unknown>).count ??
            (memosRaw as Record<string, unknown>).memory_count
        )
      : null)

  const lastSyncRaw =
    raw.last_sync_at ??
    raw.lastSyncAt ??
    raw.last_ingest_at ??
    rag.last_sync_at

  return {
    online: true,
    supported: true,
    lancedb: parseHealthState(lancedbRaw),
    fts5: parseHealthState(fts5Raw),
    memos: parseHealthState(memosRaw),
    ragChunks,
    memoryCount,
    mcpServers: parseMcpServers(raw),
    lastSyncAt: typeof lastSyncRaw === 'string' && lastSyncRaw.trim() ? lastSyncRaw.trim() : null,
  }
}

export async function GET(req: NextRequest) {
  const role = await getRole(req)
  if (role !== 'owner') {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401, headers: NO_STORE_HEADERS })
  }

  const upstream = await proxyToAgent(req, '/admin/status', {
    method: 'GET',
    skipAuthCheck: true,
  })

  if (upstream.status === 404) {
    const fallback: AgentStatusView = {
      online: true,
      supported: false,
      error: '当前 Agent 版本未提供 /admin/status 接口',
      lancedb: 'unknown',
      fts5: 'unknown',
      memos: 'unknown',
      ragChunks: null,
      memoryCount: null,
      mcpServers: [],
      lastSyncAt: null,
    }
    return NextResponse.json(fallback, { status: 200, headers: NO_STORE_HEADERS })
  }

  if (!upstream.ok) {
    const offline: AgentStatusView = {
      online: false,
      supported: false,
      error: upstream.status === 504 ? 'Agent 状态探测超时' : 'Agent 服务离线或暂时不可用',
      lancedb: 'degraded',
      fts5: 'degraded',
      memos: 'degraded',
      ragChunks: null,
      memoryCount: null,
      mcpServers: [],
      lastSyncAt: null,
    }
    return NextResponse.json(offline, { status: 200, headers: NO_STORE_HEADERS })
  }

  try {
    const data = (await upstream.json()) as unknown
    return NextResponse.json(normalizeAgentStatus(data), {
      status: 200,
      headers: NO_STORE_HEADERS,
    })
  } catch {
    const degraded: AgentStatusView = {
      online: true,
      supported: false,
      error: 'Agent 状态响应格式异常',
      lancedb: 'unknown',
      fts5: 'unknown',
      memos: 'unknown',
      ragChunks: null,
      memoryCount: null,
      mcpServers: [],
      lastSyncAt: null,
    }
    return NextResponse.json(degraded, { status: 200, headers: NO_STORE_HEADERS })
  }
}
