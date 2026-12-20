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
      ? 'bg-teal-400/85'
      : state === 'degraded'
        ? 'bg-rose-400/85'
        : 'bg-zinc-600'

  const textClass =
    state === 'healthy'
      ? 'text-zinc-300 border-white/[0.08] bg-white/[0.02]'
      : state === 'degraded'
        ? 'text-rose-300/90 border-rose-400/20 bg-rose-500/[0.06]'
        : 'text-zinc-500 border-white/[0.06] bg-white/[0.015]'

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 font-mono text-[10px] tracking-wide ${textClass}`}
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
      glowColor="rgba(129, 140, 248, 0.08)"
      className="h-full min-h-[248px] rounded-[28px] border border-white/[0.07] bg-zinc-900/45 p-6 backdrop-blur-md"
    >
      <div className="flex h-full flex-col justify-between gap-5">
        <div className="space-y-4">
          {/* 顶部栏 */}
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-3">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-white/[0.08] bg-white/[0.03] text-indigo-300/90">
                <FiCpu className="h-4 w-4" />
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="text-base font-semibold tracking-wide text-white">
                  青砚运行态
                </h3>
                {loading && !status ? (
                  <span className="text-[11px] text-zinc-500">检测中</span>
                ) : status?.online ? (
                  <span className="inline-flex items-center gap-1.5 text-[11px] text-teal-300/85">
                    <span className="h-1.5 w-1.5 rounded-full bg-teal-400/85" />
                    在线
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1.5 text-[11px] text-zinc-500">
                    <span className="h-1.5 w-1.5 rounded-full bg-zinc-600" />
                    离线
                  </span>
                )}
              </div>
            </div>

            <button
              type="button"
              onClick={() => void loadStatus()}
              disabled={loading}
              aria-label="刷新 Agent 状态"
              className="inline-flex h-8 w-8 items-center justify-center rounded-xl border border-white/[0.08] bg-white/[0.02] text-zinc-400 transition-colors hover:border-white/20 hover:text-zinc-100 disabled:opacity-50"
            >
              <FiRefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            </button>
          </div>

          {/* 核心存储健康胶囊 */}
          <div className="flex flex-wrap items-center gap-1.5">
            <HealthPill label="LanceDB" state={status?.lancedb ?? 'unknown'} />
            <HealthPill label="FTS5" state={status?.fts5 ?? 'unknown'} />
            <HealthPill label="MemOS" state={status?.memos ?? 'unknown'} />
          </div>

          {/* 计数指标带（细线分隔，去掉双层套盒） */}
          <div className="grid grid-cols-2 divide-x divide-white/[0.06] border-y border-white/[0.06] py-3">
            <div className="pr-4">
              <p className="text-[11px] text-zinc-500">RAG 切片</p>
              <p className="mt-1 font-mono text-base font-semibold tabular-nums text-zinc-100">
                {status?.ragChunks !== null && status?.ragChunks !== undefined
                  ? status.ragChunks.toLocaleString('zh-CN')
                  : '—'}
              </p>
            </div>
            <div className="pl-4">
              <p className="text-[11px] text-zinc-500">MemOS 记忆</p>
              <p className="mt-1 font-mono text-base font-semibold tabular-nums text-zinc-100">
                {displayedMemories !== null ? displayedMemories.toLocaleString('zh-CN') : '—'}
              </p>
            </div>
          </div>

          {/* MCP 工具服务状态 */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-[11px] text-zinc-500">MCP 工具服务</span>
            <div className="flex flex-wrap items-center gap-1.5">
              {mcpList.map(server => (
                <span
                  key={server.name}
                  className="inline-flex items-center gap-1.5 rounded-full border border-white/[0.07] bg-white/[0.02] px-2.5 py-0.5 text-[11px] text-zinc-300"
                >
                  <span
                    className={`h-1.5 w-1.5 rounded-full ${
                      server.connected ? 'bg-teal-400/85' : 'bg-zinc-600'
                    }`}
                  />
                  <span>{server.name}</span>
                  {typeof server.toolCount === 'number' && (
                    <span className="font-mono text-[10px] tabular-nums text-zinc-500">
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
        <div className="space-y-2 border-t border-white/[0.06] pt-4">
          <div className="flex items-center justify-between gap-3">
            <span className="text-[11px] font-light text-zinc-500">
              增量刷新文档与作品知识库
            </span>
            <button
              type="button"
              onClick={handleSync}
              disabled={isSyncing}
              className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-indigo-400/25 bg-indigo-500/15 px-3 py-1.5 text-xs font-medium text-indigo-200 transition-colors hover:border-indigo-400/40 hover:bg-indigo-500/25 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <FiRefreshCw className={`h-3.5 w-3.5 ${isSyncing ? 'animate-spin' : ''}`} />
              <span>{isSyncing ? '同步中…' : '同步知识库'}</span>
            </button>
          </div>

          {syncNotice && (
            <p className="inline-flex items-center gap-1.5 text-[11px] text-teal-300/90">
              <FiCheck className="h-3 w-3" />
              <span>{syncNotice}</span>
            </p>
          )}
          {syncError && (
            <p className="text-[11px] text-rose-300/90">{syncError}</p>
          )}
        </div>
      </div>
    </SpotlightCard>
  )
}
