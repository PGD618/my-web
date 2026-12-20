'use client'

import { useEffect, useMemo, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useOwnerSession } from '@/shared/auth/OwnerSessionProvider'
import {
  FiCheck,
  FiClock,
  FiDatabase,
  FiEdit3,
  FiLayers,
  FiMessageCircle,
  FiRefreshCw,
  FiSearch,
  FiSend,
  FiTrash2,
  FiX,
} from 'react-icons/fi'
import { SpotlightCard } from '@/shared/ui/SpotlightCard'
import { Tooltip } from '@/shared/ui/Tooltip'
import { QingyanAvatar } from '@/features/ai-pet/components/QingyanAvatar'
import { AdminPageShell } from '@/features/admin/components/AdminPageShell'
import { ConfirmDialog } from '@/features/admin/components/ConfirmDialog'
import { ErrorBanner } from '@/features/admin/components/ErrorBanner'
import { useAdminMutation, useAdminResource } from '@/features/admin/hooks/useAdminResource'
import {
  countMemories,
  filterMemories,
  groupMemoriesByDate,
  parseMemoryTimestamp,
} from '@/features/admin/memoryFormat'
import type { MemoryNarrative, MemosMemory } from '@/features/admin/types'

function NarrativeSkeleton() {
  return (
    <div className="space-y-3 py-1" aria-label="青砚正在整理记忆印象">
      <div className="h-3.5 w-11/12 animate-pulse rounded-full bg-white/[0.06]" />
      <div className="h-3.5 w-full animate-pulse rounded-full bg-white/[0.05]" />
      <div className="h-3.5 w-4/5 animate-pulse rounded-full bg-white/[0.05]" />
      <p className="pt-1 text-[11px] font-light tracking-wide text-zinc-500">
        青砚正在梳理对你的印象…
      </p>
    </div>
  )
}

function MemoryListSkeleton() {
  return (
    <div className="space-y-3" aria-label="正在加载原始记忆">
      {[0, 1, 2].map(i => (
        <div
          key={i}
          className="rounded-2xl border border-white/[0.06] bg-zinc-900/35 px-5 py-4"
        >
          <div className="space-y-2.5">
            <div className="h-3.5 w-5/6 animate-pulse rounded-full bg-white/[0.06]" />
            <div className="h-3.5 w-2/3 animate-pulse rounded-full bg-white/[0.04]" />
            <div className="h-2.5 w-24 animate-pulse rounded-full bg-white/[0.04] pt-1" />
          </div>
        </div>
      ))}
    </div>
  )
}

function DeleteMemoryButton({
  disabled,
  onClick,
}: {
  disabled: boolean
  onClick: () => void
}) {
  const [hovered, setHovered] = useState(false)

  return (
    <div className="relative flex shrink-0 items-center justify-center">
      <button
        type="button"
        onClick={onClick}
        disabled={disabled}
        aria-label="删除这条记忆"
        onMouseEnter={() => setHovered(true)}
        onMouseLeave={() => setHovered(false)}
        onFocus={() => setHovered(true)}
        onBlur={() => setHovered(false)}
        className="flex h-8 w-8 items-center justify-center rounded-xl border border-transparent text-zinc-600 transition-all hover:border-red-500/25 hover:bg-red-500/10 hover:text-red-400 focus-visible:border-red-500/30 focus-visible:text-red-400 focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-40 sm:opacity-65 sm:group-hover:opacity-100"
      >
        <FiTrash2 className="h-3.5 w-3.5" />
      </button>
      <Tooltip visible={hovered && !disabled}>删除记忆</Tooltip>
    </div>
  )
}

/**
 * 青砚记忆库：展示「青砚眼中的你」叙事印象、MemOS 纠错反馈入口与按日期归组的原始记忆档案。
 */
export function AdminMemoriesClient() {
  const router = useRouter()
  const { setIsOwner } = useOwnerSession()

  useEffect(() => {
    setIsOwner(true)
  }, [setIsOwner])

  const { data, setData, loading, error, reload } = useAdminResource<MemosMemory[]>(
    '/api/admin/memories',
    json => json.items ?? []
  )
  // 青砚口吻的概括，与下方条目列表独立加载，避免 LLM 生成耗时拖慢列表首屏。
  const narrative = useAdminResource<MemoryNarrative>('/api/admin/memories/narrative', json => json, {
    errorMessage: status =>
      status === 504
        ? '青砚整理耗时较长，后台可能仍在生成，稍等几秒点右侧重新获取即可'
        : `生成失败（${status}），稍后重试`,
  })

  const [regenerating, setRegenerating] = useState(false)
  const { processingId, errors, setError, run } = useAdminMutation()
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null)
  const [feedback, setFeedback] = useState('')
  const [feedbackSending, setFeedbackSending] = useState(false)
  const [feedbackDone, setFeedbackDone] = useState(false)
  const [searchQuery, setSearchQuery] = useState('')

  const items = useMemo(() => data ?? [], [data])
  const { visible: totalVisible, folded: totalFolded } = useMemo(() => countMemories(items), [items])
  const filteredItems = useMemo(() => filterMemories(items, searchQuery), [items, searchQuery])
  const groupedItems = useMemo(() => groupMemoriesByDate(filteredItems), [filteredItems])

  const confirmTarget = useMemo(
    () => (confirmDeleteId ? items.find(item => item.id === confirmDeleteId) ?? null : null),
    [confirmDeleteId, items]
  )

  // 一条展示可能折叠了几条相似记忆：优先删折叠项再删主条目；
  // 若中途部分失败，立刻从本地状态剔除已成功删除的 ID，避免重试时对已删条目重复请求或展示过时计数。
  async function handleDelete(id: string) {
    const target = items.find(item => item.id === id)
    const ids = [...(target?.duplicate_ids ?? []), id]
    const succeededIds = new Set<string>()

    const syncDeletedToState = () => {
      if (succeededIds.size === 0) return
      setData(prev => {
        if (!prev) return prev
        const next: MemosMemory[] = []
        for (const item of prev) {
          if (item.id !== id) {
            next.push(item)
            continue
          }
          const remaining = [item.id, ...(item.duplicate_ids ?? [])].filter(
            memId => !succeededIds.has(memId)
          )
          if (remaining.length > 0) {
            next.push({
              ...item,
              id: remaining[0],
              duplicate_ids: remaining.slice(1),
            })
          }
        }
        return next
      })
    }

    await run(
      id,
      async () => {
        try {
          for (const memoryId of ids) {
            const res = await fetch(`/api/admin/memories/${encodeURIComponent(memoryId)}`, {
              method: 'DELETE',
            })
            if (!res.ok) {
              syncDeletedToState()
              return res
            }
            succeededIds.add(memoryId)
          }
          return new Response(null, { status: 200 })
        } catch (err) {
          syncDeletedToState()
          throw err
        }
      },
      {
        networkError: '删除失败，请重试',
        onSuccess: syncDeletedToState,
      }
    )
    setConfirmDeleteId(null)
  }

  async function handleRegenerate() {
    setRegenerating(true)
    narrative.setError(null)
    setError('narrative', null)
    try {
      const res = await fetch('/api/admin/memories/narrative?refresh=true')
      if (res.status === 401 || res.status === 403) {
        setIsOwner(false)
        router.push('/admin/login')
        return
      }
      if (res.ok) {
        narrative.setData(await res.json())
      } else if (res.status === 504) {
        setError('narrative', '整理耗时较长，后台可能仍在生成，稍等几秒点「重新获取」即可')
      } else {
        setError('narrative', `生成失败（${res.status}）`)
      }
    } catch {
      setError('narrative', '生成失败，请重试')
    } finally {
      setRegenerating(false)
    }
  }

  async function handleFeedback() {
    if (!feedback.trim() || feedbackSending) return
    setFeedbackSending(true)
    setFeedbackDone(false)
    setError('feedback', null)
    try {
      const res = await fetch('/api/admin/memories/feedback', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ content: feedback.trim() }),
      })
      if (res.status === 401 || res.status === 403) {
        setIsOwner(false)
        router.push('/admin/login')
        return
      }
      if (!res.ok) {
        setError('feedback', `发送失败（${res.status}）`)
        return
      }
      setFeedback('')
      setFeedbackDone(true)
    } catch {
      setError('feedback', '发送失败，请重试')
    } finally {
      setFeedbackSending(false)
    }
  }

  const narrativeBusy = narrative.loading || regenerating
  const confirmFoldedCount = confirmTarget?.duplicate_ids?.length ?? 0

  return (
    <AdminPageShell
      icon={FiDatabase}
      title="青砚记忆库"
      subtitle="MemOS Long-Term Memories"
      actions={
        <div className="flex items-center gap-2">
          {!loading && (
            <span className="hidden rounded-full border border-white/[0.08] bg-white/[0.03] px-3 py-1 text-[11px] font-mono tabular-nums text-zinc-400 sm:inline-flex">
              {totalVisible} 条记忆
            </span>
          )}
          <Link
            href="/chat"
            className="inline-flex h-10 items-center gap-1.5 rounded-2xl border border-white/[0.09] bg-white/[0.03] px-3.5 text-xs font-light text-zinc-300 transition-colors hover:border-white/20 hover:bg-white/[0.07] hover:text-white"
          >
            <FiMessageCircle className="h-3.5 w-3.5 text-blue-400" />
            <span className="hidden sm:inline">与青砚对话</span>
          </Link>
        </div>
      }
    >
      <ConfirmDialog
        isOpen={confirmDeleteId !== null}
        title="删除这条记忆"
        message={
          confirmFoldedCount > 0
            ? `确认删除吗？折叠在其中的 ${confirmFoldedCount} 条相似记忆会一并移除，删除后无法撤销。`
            : '确认删除这条记忆吗？删除后无法撤销，如需恢复只能重新告知青砚。'
        }
        preview={confirmTarget?.text}
        confirmLabel="确认删除"
        isDangerous
        isLoading={processingId === confirmDeleteId}
        onConfirm={() => {
          if (confirmDeleteId) handleDelete(confirmDeleteId)
        }}
        onCancel={() => setConfirmDeleteId(null)}
      />

      <div className="space-y-8">
        {/* ═══ Section 1: 青砚眼中的你（叙事印象） ═══ */}
        <SpotlightCard
          glowColor="rgba(59, 130, 246, 0.14)"
          className="rounded-[28px] border border-white/[0.08] bg-linear-to-b from-zinc-900/65 to-zinc-950/85 p-6 backdrop-blur-xl sm:p-7"
        >
          <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <QingyanAvatar size="sm" active={!narrativeBusy} />
              <div>
                <div className="flex items-center gap-2">
                  <h2 className="text-sm font-semibold tracking-wide text-white">青砚眼中的你</h2>
                  {!narrativeBusy && narrative.data?.text && (
                    <span className="rounded-full border border-white/[0.07] bg-white/[0.03] px-2 py-0.5 text-[10px] font-mono text-zinc-500">
                      {narrative.data.cached ? 'cached' : 'fresh'}
                    </span>
                  )}
                </div>
                <p className="text-[10px] font-mono uppercase tracking-[0.18em] text-zinc-500">
                  Qingyan&apos;s Impression
                </p>
              </div>
            </div>

            <button
              type="button"
              disabled={narrativeBusy}
              onClick={handleRegenerate}
              className="inline-flex items-center gap-1.5 rounded-full border border-white/[0.09] bg-white/[0.03] px-3.5 py-1.5 text-xs font-light text-zinc-300 transition-all hover:border-white/20 hover:bg-white/[0.08] hover:text-white active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-45"
            >
              <FiRefreshCw className={`h-3.5 w-3.5 ${narrativeBusy ? 'animate-spin text-blue-400' : ''}`} />
              <span>{regenerating ? '整理中…' : '换个说法'}</span>
            </button>
          </div>

          {narrativeBusy ? (
            <NarrativeSkeleton />
          ) : narrative.data?.text ? (
            <>
              <div className="border-l-2 border-blue-400/25 pl-4">
                <p className="whitespace-pre-line text-[14.5px] font-light leading-[1.9] tracking-[0.01em] text-zinc-200">
                  {narrative.data.text}
                </p>
              </div>
              <div className="mt-5 flex flex-wrap items-center justify-between gap-2 border-t border-white/[0.05] pt-3.5 text-[11px] font-light text-zinc-500">
                <span>
                  基于 <span className="font-mono text-zinc-400">{narrative.data.memory_count}</span> 条记忆归纳 · 具体细节以下方原始记录为准
                </span>
              </div>
            </>
          ) : (
            !narrative.error && (
              <p className="text-xs font-light leading-relaxed text-zinc-500">
                还没有沉淀足够记忆。去和青砚聊几句后，这里会渐渐成形。
              </p>
            )
          )}

          {(narrative.error || errors.narrative) && (
            <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-red-500/20 bg-red-500/[0.07] px-4 py-2.5 text-xs font-light text-red-300">
              <span>{narrative.error ?? errors.narrative}</span>
              <button
                type="button"
                disabled={narrativeBusy}
                onClick={() => {
                  setError('narrative', null)
                  narrative.reload()
                }}
                className="shrink-0 rounded-full border border-red-400/25 bg-red-500/10 px-3 py-1 text-[11px] font-normal text-red-200 transition-colors hover:border-red-400/40 hover:bg-red-500/20 hover:text-white disabled:opacity-50"
              >
                重新获取
              </button>
            </div>
          )}
        </SpotlightCard>

        {/* ═══ Section 2: 记忆纠错 ═══ */}
        <SpotlightCard
          glowColor="rgba(255, 255, 255, 0.05)"
          className="rounded-[24px] border border-white/[0.07] bg-zinc-900/45 p-5 backdrop-blur-xl sm:p-6"
        >
          <div className="mb-3.5 flex items-start justify-between gap-3">
            <div>
              <h2 className="flex items-center gap-2 text-sm font-medium tracking-wide text-zinc-100">
                <FiEdit3 className="h-3.5 w-3.5 text-zinc-400" />
                <span>记忆纠错</span>
              </h2>
              <p className="mt-1 text-xs font-light leading-relaxed text-zinc-400">
                记错了直接在这里纠正，比如「不对，我现在已经大三了」—— MemOS 会按此修正已有记忆，而不是重复新增一条。
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 rounded-2xl border border-white/[0.09] bg-zinc-950/75 p-1.5 pl-4 transition-colors focus-within:border-blue-400/35 focus-within:ring-1 focus-within:ring-blue-400/15">
            <input
              value={feedback}
              onChange={e => {
                setFeedback(e.target.value)
                setFeedbackDone(false)
              }}
              onKeyDown={e => {
                if (e.key === 'Enter' && !e.nativeEvent.isComposing) {
                  e.preventDefault()
                  handleFeedback()
                }
              }}
              placeholder="不对，实际上是……"
              className="min-w-0 flex-1 bg-transparent py-1.5 text-sm font-light text-zinc-100 placeholder:text-zinc-600 focus:outline-none"
            />
            <button
              type="button"
              disabled={feedbackSending || !feedback.trim()}
              onClick={handleFeedback}
              className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-white px-4 py-2 text-xs font-medium text-zinc-950 transition-all hover:bg-zinc-200 active:scale-[0.98] disabled:cursor-not-allowed disabled:bg-white/[0.06] disabled:text-zinc-600"
            >
              <FiSend className="h-3.5 w-3.5" />
              <span>{feedbackSending ? '发送中…' : '提交纠错'}</span>
            </button>
          </div>

          <ErrorBanner message={errors.feedback} className="mt-3" />

          {feedbackDone && (
            <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-emerald-500/20 bg-emerald-500/[0.07] px-3.5 py-2 text-xs font-light text-emerald-300">
              <span className="inline-flex items-center gap-1.5">
                <FiCheck className="h-3.5 w-3.5 text-emerald-400" />
                已提交至 MemOS 修正记忆
              </span>
              <button
                type="button"
                onClick={() => reload()}
                className="font-normal text-emerald-200 underline decoration-emerald-400/40 underline-offset-4 transition-colors hover:text-white"
              >
                刷新下方列表
              </button>
            </div>
          )}
        </SpotlightCard>

        {/* ═══ Section 3: 原始记忆档案 ═══ */}
        <section className="space-y-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex flex-wrap items-center gap-2.5">
              <h2 className="text-xs font-mono uppercase tracking-[0.22em] text-zinc-400">
                原始记忆 · Raw Archive
              </h2>
              {!loading && (
                <span className="rounded-full border border-white/[0.08] bg-white/[0.03] px-2.5 py-0.5 text-[11px] font-mono tabular-nums text-zinc-400">
                  {searchQuery.trim() ? `${filteredItems.length} / ${totalVisible}` : `${totalVisible} 条`}
                </span>
              )}
              {!loading && totalFolded > 0 && (
                <span className="inline-flex items-center gap-1 text-[11px] font-light text-zinc-500">
                  <FiLayers className="h-3 w-3 text-zinc-600" />
                  已折叠 {totalFolded} 条相似
                </span>
              )}
            </div>

            <div className="flex items-center gap-2">
              <div className="relative flex-1 sm:w-56 sm:flex-initial">
                <FiSearch className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-zinc-500" />
                <input
                  value={searchQuery}
                  onChange={e => setSearchQuery(e.target.value)}
                  placeholder="搜索内容或日期…"
                  aria-label="搜索记忆"
                  className="w-full rounded-xl border border-white/[0.08] bg-zinc-900/50 py-1.5 pr-8 pl-9 text-xs font-light text-zinc-200 placeholder:text-zinc-600 transition-colors focus:border-white/20 focus:bg-zinc-900/80 focus:outline-none"
                />
                {searchQuery && (
                  <button
                    type="button"
                    aria-label="清空搜索"
                    onClick={() => setSearchQuery('')}
                    className="absolute top-1/2 right-2.5 -translate-y-1/2 text-zinc-500 transition-colors hover:text-zinc-200"
                  >
                    <FiX className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>

              <button
                type="button"
                onClick={() => reload()}
                disabled={loading}
                aria-label="刷新记忆列表"
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-white/[0.08] bg-zinc-900/50 text-zinc-400 transition-colors hover:border-white/20 hover:bg-white/[0.06] hover:text-white disabled:opacity-45"
              >
                <FiRefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
              </button>
            </div>
          </div>

          <ErrorBanner message={error} />

          {loading ? (
            <MemoryListSkeleton />
          ) : groupedItems.length === 0 ? (
            <div className="rounded-[24px] border border-dashed border-white/[0.08] bg-zinc-900/25 px-6 py-12 text-center">
              <p className="text-sm font-light text-zinc-400">
                {searchQuery.trim() ? `没有找到包含「${searchQuery.trim()}」的记忆` : '暂无记忆记录'}
              </p>
              {searchQuery.trim() && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  className="mt-3 rounded-full border border-white/10 bg-white/[0.04] px-3.5 py-1 text-xs font-light text-zinc-300 transition-colors hover:border-white/20 hover:text-white"
                >
                  清除搜索
                </button>
              )}
            </div>
          ) : (
            <div className="space-y-6">
              {groupedItems.map(group => (
                <div key={group.dateKey} className="space-y-2.5">
                  <div className="flex items-center gap-3 px-1">
                    <span className="h-1.5 w-1.5 rounded-full bg-zinc-600" />
                    <span className="text-[11px] font-mono tracking-[0.12em] text-zinc-500">
                      {group.dateLabel}
                    </span>
                    <div className="h-px flex-1 bg-white/[0.05]" />
                    <span className="text-[10px] font-mono tabular-nums text-zinc-600">
                      {group.items.length} 条
                    </span>
                  </div>

                  <div className="space-y-2.5">
                    {group.items.map(item => {
                      const parsedTime = parseMemoryTimestamp(item.created_at)
                      const foldedCount = item.duplicate_ids?.length ?? 0

                      return (
                        <article
                          key={item.id}
                          className="group rounded-2xl border border-white/[0.06] bg-zinc-900/40 px-5 py-4 backdrop-blur-md transition-all duration-200 hover:border-white/[0.13] hover:bg-zinc-900/65"
                        >
                          <div className="flex items-start justify-between gap-4">
                            <div className="min-w-0 flex-1">
                              <p className="text-[14px] font-light leading-[1.78] text-zinc-200">
                                {item.text}
                              </p>

                              <div className="mt-3 flex flex-wrap items-center gap-2.5 text-[11px] text-zinc-500">
                                {parsedTime?.timeLabel ? (
                                  <span className="inline-flex items-center gap-1 font-mono tabular-nums text-zinc-500">
                                    <FiClock className="h-3 w-3 text-zinc-600" />
                                    {parsedTime.timeLabel}
                                  </span>
                                ) : item.created_at ? (
                                  <span className="font-mono text-zinc-600">{item.created_at}</span>
                                ) : null}

                                {foldedCount > 0 && (
                                  <span className="inline-flex items-center gap-1 rounded-full border border-white/[0.07] bg-white/[0.03] px-2 py-0.5 text-[10px] text-zinc-400">
                                    <FiLayers className="h-2.5 w-2.5 text-zinc-500" />
                                    已折叠 +{foldedCount} 条相似
                                  </span>
                                )}
                              </div>

                              <ErrorBanner message={errors[item.id]} className="mt-3" />
                            </div>

                            <DeleteMemoryButton
                              disabled={processingId === item.id}
                              onClick={() => setConfirmDeleteId(item.id)}
                            />
                          </div>
                        </article>
                      )
                    })}
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </AdminPageShell>
  )
}
