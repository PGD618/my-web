'use client'

import { useCallback, useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { FiCheck, FiCpu, FiRefreshCw } from 'react-icons/fi'
import { useOwnerSession } from '@/shared/auth/OwnerSessionProvider'
import { SpotlightCard } from '@/shared/ui/SpotlightCard'
import { fetchAdminJson, useAdminMutation } from '@/features/admin/hooks/useAdminResource'
import type { AgentStatusView, HealthState } from '@/features/admin/types'

function HealthPill({ label, state }: { label: string; state: HealthState }) {
  const dotClass =
    state === 'healthy'
      ? 'bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.8)]'
      : state === 'degraded'
        ? 'bg-amber-400 shadow-[0_0_6px_rgba(251,191,36,0.7)]'
        : 'bg-zinc-600'

  const textClass =
    state === 'healthy'
      ? 'text-zinc-200 border-emerald-500/20 bg-emerald-500/[0.06]'
      : state === 'degraded'
        ? 'text-amber-200/90 border-amber-500/20 bg-amber-500/[0.06]'
        : 'text-zinc-500 border-white/[0.07] bg-white/[0.02]'

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 font-mono text-[10px] tracking-wider ${textClass}`}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${dotClass}`} />
      {label}
    </span>
  )
}

function formatSyncSummary(payload: unknown): string {
  if (!payload || typeof payload !== 'object') return '知识库同步已完成'
  const obj = payload as Record<string, unknown>

  const parts: string[] = []
  const memos = obj.memos && typeof obj.memos === 'object' ? (obj.memos as Record<string, unknown>) : null
  if (memos?.configured) {
    if (typeof memos.error === 'string') {
      parts.push(`Memos：${memos.error}`)
    } else if (typeof memos.synced === 'number') {
      parts.push(`Memos 更新 ${memos.synced} 篇`)
    }
  }
  const notes = obj.notes && typeof obj.notes === 'object' ? (obj.notes as Record<string, unknown>) : null
  if (notes?.configured) {
    if (typeof notes.error === 'string') {
      parts.push(`笔记：${notes.error}`)
    } else if (typeof notes.files_updated === 'number') {
      parts.push(`笔记更新 ${notes.files_updated} 篇`)
    }
  }
  if (parts.length > 0) {
    return `同步完成 · ${parts.join('，')}`
  }

  const count =
    typeof obj.chunks === 'number'
      ? obj.chunks
      : typeof obj.indexed === 'number'
        ? obj.indexed
        : typeof obj.synced === 'number'
          ? obj.synced
          : typeof obj.updated === 'number'
            ? obj.updated
            : null
  if (count !== null) {
    return `同步完成 · 已更新 ${count} 条切片`
  }
  if (typeof obj.message === 'string' && obj.message.trim()) {
    return obj.message.trim()
  }
  return '知识库同步已完成'
}

export function AgentControlCard({
  fallbackMemoryCount,
  onSynced,
}: {
  fallbackMemoryCount?: number
  onSynced?: () => void
}) {
  const router = useRouter()
  const { setIsOwner } = useOwnerSession()
  const { processingId, errors, run } = useAdminMutation()

  const [status, setStatus] = useState<AgentStatusView | null>(null)
  const [loading, setLoading] = useState(true)
  const [syncNotice, setSyncNotice] = useState<string | null>(null)

  const loadStatus = useCallback(async () => {
    setLoading(true)
    try {
      const result = await fetchAdminJson('/api/admin/agent-status', router, () =>
        setIsOwner(false)
      )
      if (result.kind === 'ok') {
        setStatus(result.json as AgentStatusView)
      }
    } catch {
      setStatus({
        online: false,
        supported: false,
        error: '无法连接 Agent 状态接口',
        lancedb: 'degraded',
        fts5: 'degraded',
        memos: 'degraded',
        ragChunks: null,
        memoryCount: null,
        mcpServers: [],
        lastSyncAt: null,
      })
    } finally {
      setLoading(false)
    }
  }, [router, setIsOwner])

  useEffect(() => {
    let cancelled = false
    fetchAdminJson('/api/admin/agent-status', router, () => setIsOwner(false))
      .then(result => {
        if (cancelled) return
        if (result.kind === 'ok') {
          setStatus(result.json as AgentStatusView)
        }
      })
      .catch(() => {
        if (!cancelled) {
          setStatus({
            online: false,
            supported: false,
            error: '无法连接 Agent 状态接口',
            lancedb: 'degraded',
            fts5: 'degraded',
            memos: 'degraded',
            ragChunks: null,
            memoryCount: null,
            mcpServers: [],
            lastSyncAt: null,
          })
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [router, setIsOwner])

  const handleSync = () => {
    setSyncNotice(null)
    void run(
      'ingest-sync',
      () => fetch('/api/admin/ingest/sync', { method: 'POST' }),
      {
        errorKey: 'sync',
        onSuccess: async res => {
          const json = await res.json().catch(() => null)
          setSyncNotice(formatSyncSummary(json))
          void loadStatus()
          onSynced?.()
        },
        onError: async res => {
          const json = (await res.json().catch(() => null)) as { error?: string } | null
          return json?.error ?? `同步失败（${res.status}）`
        },
        networkError: '知识库同步请求失败，请检查 Agent 服务状态',
      }
    )
  }

  const isSyncing = processingId === 'ingest-sync'
  const syncError = errors.sync
  const displayedMemories = status?.memoryCount ?? fallbackMemoryCount ?? null

  // 合并后端上报的 MCP 服务与默认核心服务位（BeeCount / Memos），便于一眼识别连接状态
  const mcpList = (() => {
    const reported = status?.mcpServers ?? []
    if (reported.length > 0) return reported
    return [
      { name: 'BeeCount', connected: false, toolCount: null },
      { name: 'Memos', connected: false, toolCount: null },
    ]
  })()

  return (
    <SpotlightCard
      glowColor="rgba(59, 130, 246, 0.12)"
      className="h-full min-h-[260px] rounded-[28px] border border-white/[0.07] bg-zinc-900/45 p-6 backdrop-blur-md"
    >
      <div className="flex h-full flex-col justify-between gap-5">
        <div className="space-y-4">
          {/* 顶部栏 */}
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-2xl border border-blue-500/20 bg-blue-500/10 text-blue-400">
                <FiCpu className="h-4 w-4" />
              </div>
              <div>
                <h3 className="text-base font-semibold tracking-wide text-white">
                  青砚运行态
                </h3>
                <p className="text-[10px] font-mono uppercase tracking-[0.18em] text-zinc-500">
                  Agent &amp; MCP Control
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              {loading && !status ? (
                <span className="font-mono text-[10px] uppercase tracking-[0.16em] text-zinc-600">
                  Checking
                </span>
              ) : status?.online ? (
                <span className="inline-flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.16em] text-emerald-400/90">
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.8)]" />
                  Online
                </span>
              ) : (
                <span className="inline-flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.16em] text-zinc-500">
                  <span className="h-1.5 w-1.5 rounded-full bg-zinc-600" />
                  Offline
                </span>
              )}
              <button
                type="button"
                onClick={() => void loadStatus()}
                disabled={loading}
                aria-label="刷新 Agent 状态"
                className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-white/[0.08] bg-white/[0.02] text-zinc-400 transition-colors hover:border-white/20 hover:text-zinc-100 disabled:opacity-50"
              >
                <FiRefreshCw className={`h-3 w-3 ${loading ? 'animate-spin' : ''}`} />
              </button>
            </div>
          </div>

          {/* 核心存储健康胶囊 */}
          <div className="flex flex-wrap items-center gap-1.5">
            <HealthPill label="LanceDB" state={status?.lancedb ?? 'unknown'} />
            <HealthPill label="FTS5" state={status?.fts5 ?? 'unknown'} />
            <HealthPill label="MemOS" state={status?.memos ?? 'unknown'} />
          </div>

          {/* 计数指标 */}
          <div className="grid grid-cols-2 gap-2.5">
            <div className="rounded-2xl border border-white/[0.06] bg-zinc-950/55 px-3.5 py-2.5">
              <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-zinc-500">
                RAG 切片
              </p>
              <p className="mt-1 font-mono text-sm font-semibold tabular-nums text-zinc-100">
                {status?.ragChunks !== null && status?.ragChunks !== undefined
                  ? status.ragChunks.toLocaleString('zh-CN')
                  : '—'}
              </p>
            </div>
            <div className="rounded-2xl border border-white/[0.06] bg-zinc-950/55 px-3.5 py-2.5">
              <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-zinc-500">
                MemOS 记忆
              </p>
              <p className="mt-1 font-mono text-sm font-semibold tabular-nums text-zinc-100">
                {displayedMemories !== null ? displayedMemories.toLocaleString('zh-CN') : '—'}
              </p>
            </div>
          </div>

          {/* MCP 工具服务状态 */}
          <div className="space-y-1.5">
            <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-zinc-500">
              MCP Tool Servers
            </p>
            <div className="flex flex-wrap items-center gap-1.5">
              {mcpList.map(server => (
                <span
                  key={server.name}
                  className="inline-flex items-center gap-1.5 rounded-full border border-white/[0.07] bg-zinc-950/60 px-2.5 py-0.5 text-[11px] text-zinc-300"
                >
                  <span
                    className={`h-1.5 w-1.5 rounded-full ${
                      server.connected
                        ? 'bg-emerald-400 shadow-[0_0_6px_rgba(52,211,153,0.7)]'
                        : 'bg-zinc-600'
                    }`}
                  />
                  <span>{server.name}</span>
                  {typeof server.toolCount === 'number' && (
                    <span className="font-mono text-[9px] text-zinc-500">
                      {server.toolCount}
                    </span>
                  )}
                </span>
              ))}
            </div>
          </div>

          {status?.error && (
            <p className="text-[11px] font-light text-zinc-500">{status.error}</p>
          )}
        </div>

        {/* 一键同步知识库操作区 */}
        <div className="space-y-2 border-t border-white/5 pt-4">
          <div className="flex items-center justify-between gap-3">
            <span className="text-[11px] font-light text-zinc-500">
              增量刷新文档与作品知识库
            </span>
            <button
              type="button"
              onClick={handleSync}
              disabled={isSyncing}
              className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-blue-500/30 bg-blue-500/15 px-3.5 py-1.5 text-xs font-medium text-blue-200 transition-colors hover:border-blue-400/50 hover:bg-blue-500/25 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <FiRefreshCw className={`h-3.5 w-3.5 ${isSyncing ? 'animate-spin' : ''}`} />
              <span>{isSyncing ? '同步中…' : '同步知识库'}</span>
            </button>
          </div>

          {syncNotice && (
            <p className="inline-flex items-center gap-1.5 text-[11px] text-emerald-300">
              <FiCheck className="h-3 w-3" />
              <span>{syncNotice}</span>
            </p>
          )}
          {syncError && (
            <p className="text-[11px] text-amber-300/90">{syncError}</p>
          )}
        </div>
      </div>
    </SpotlightCard>
  )
}
