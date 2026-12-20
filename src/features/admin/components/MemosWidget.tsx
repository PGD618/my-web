'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import {
  FiArrowUpRight,
  FiCheck,
  FiFeather,
  FiGlobe,
  FiLock,
  FiRefreshCw,
  FiSend,
} from 'react-icons/fi'
import { useOwnerSession } from '@/shared/auth/OwnerSessionProvider'
import { SpotlightCard } from '@/shared/ui/SpotlightCard'
import { fetchAdminJson } from '@/features/admin/hooks/useAdminResource'
import { formatMemosTimestamp } from '@/shared/date/formatMemosTime'
import type {
  AdminMemoItem,
  AdminMemosResponse,
  AdminMemoVisibility,
} from '@/features/admin/types'

const MAX_MEMO_LENGTH = 5000
const DEFAULT_VISIBLE_MEMOS = 4

function formatMemoTime(raw: string | null): string {
  const parsed = formatMemosTimestamp(raw)
  return parsed?.fullLabel ?? '刚刚'
}

function sanitizeExternalHttpUrl(raw?: string | null): string | null {
  const trimmed = raw?.trim()
  if (!trimmed) return null
  try {
    const parsed = new URL(trimmed)
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return null
    }
    return parsed.toString()
  } catch {
    return null
  }
}

export function MemosWidget({
  initialConfigured,
  externalUrl,
}: {
  initialConfigured?: boolean
  externalUrl?: string | null
} = {}) {
  const router = useRouter()
  const { setIsOwner } = useOwnerSession()
  const textareaRef = useRef<HTMLTextAreaElement>(null)

  const [configured, setConfigured] = useState<boolean | null>(
    initialConfigured !== undefined ? initialConfigured : null
  )
  const [items, setItems] = useState<AdminMemoItem[]>([])
  const [loading, setLoading] = useState(initialConfigured !== false)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [showAll, setShowAll] = useState(false)

  const [draft, setDraft] = useState('')
  const [visibility, setVisibility] = useState<AdminMemoVisibility>('PRIVATE')
  const [submitting, setSubmitting] = useState(false)
  const [submitError, setSubmitError] = useState<string | null>(null)
  const [justPosted, setJustPosted] = useState(false)

  const loadMemos = useCallback(async () => {
    setLoading(true)
    setLoadError(null)
    try {
      const result = await fetchAdminJson('/api/admin/memos', router, () => setIsOwner(false))
      if (result.kind === 'ok') {
        const data = result.json as AdminMemosResponse
        setConfigured(Boolean(data.configured))
        setItems(Array.isArray(data.items) ? data.items : [])
        setLoadError(data.error ?? null)
      } else if (result.kind === 'http') {
        setConfigured(true)
        setLoadError(`随记加载失败（${result.status}）`)
      }
    } catch {
      setConfigured(true)
      setLoadError('无法连接 Memos 接口')
    } finally {
      setLoading(false)
    }
  }, [router, setIsOwner])

  useEffect(() => {
    if (initialConfigured === false) {
      return
    }
    let cancelled = false
    fetchAdminJson('/api/admin/memos', router, () => setIsOwner(false))
      .then(result => {
        if (cancelled) return
        if (result.kind === 'ok') {
          const data = result.json as AdminMemosResponse
          setConfigured(Boolean(data.configured))
          setItems(Array.isArray(data.items) ? data.items : [])
          setLoadError(data.error ?? null)
        } else if (result.kind === 'http') {
          setConfigured(true)
          setLoadError(`随记加载失败（${result.status}）`)
        }
      })
      .catch(() => {
        if (!cancelled) {
          setConfigured(true)
          setLoadError('无法连接 Memos 接口')
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [initialConfigured, router, setIsOwner])

  // 支持从 ⌘K 命令面板跳转到 /admin#quick-memo 自动滚动并聚焦输入框
  useEffect(() => {
    const focusIfHashMatches = () => {
      if (window.location.hash === '#quick-memo') {
        textareaRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' })
        textareaRef.current?.focus()
      }
    }
    focusIfHashMatches()
    window.addEventListener('hashchange', focusIfHashMatches)
    return () => window.removeEventListener('hashchange', focusIfHashMatches)
  }, [configured])

  const submitMemo = async () => {
    const trimmed = draft.trim()
    if (!trimmed || submitting) return

    setSubmitting(true)
    setSubmitError(null)

    try {
      const res = await fetch('/api/admin/memos', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ content: trimmed, visibility }),
      })

      if (res.status === 401 || res.status === 403) {
        setIsOwner(false)
        router.push('/admin/login')
        return
      }

      const json = (await res.json().catch(() => ({}))) as {
        item?: AdminMemoItem
        error?: string
      }

      if (!res.ok) {
        setSubmitError(json.error ?? `发布失败（${res.status}）`)
        return
      }

      if (json.item) {
        setItems(prev => [json.item as AdminMemoItem, ...prev].slice(0, 8))
      } else {
        void loadMemos()
      }

      setDraft('')
      setJustPosted(true)
      window.setTimeout(() => setJustPosted(false), 2000)
    } catch {
      setSubmitError('网络异常，请稍后重试')
    } finally {
      setSubmitting(false)
    }
  }

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
      e.preventDefault()
      void submitMemo()
    }
  }

  if (configured === false) {
    return (
      <div
        id="quick-memo"
        className="flex h-full flex-col justify-between rounded-[28px] border border-dashed border-white/10 bg-zinc-900/25 p-6 backdrop-blur-md"
      >
        <div>
          <div className="mb-4 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-white/[0.08] bg-white/[0.03] text-zinc-400">
                <FiFeather className="h-4 w-4" />
              </div>
              <h3 className="text-sm font-semibold tracking-wide text-zinc-200">
                Memos 随手记
              </h3>
            </div>
            <span className="text-[11px] text-zinc-600">未配置</span>
          </div>
          <p className="text-xs font-light leading-relaxed text-zinc-500">
            在服务端配置 Memos 地址与个人访问令牌后，即可在控制台直接速记并浏览最近动态。
          </p>
        </div>
        <p className="mt-4 w-fit rounded-lg border border-white/[0.06] bg-zinc-950/60 px-2.5 py-1 font-mono text-[10px] text-zinc-400">
          配置 PRIVATE_MEMOS_URL 与 PRIVATE_MEMOS_TOKEN 后启用
        </p>
      </div>
    )
  }

  const visibleItems = showAll ? items : items.slice(0, DEFAULT_VISIBLE_MEMOS)
  const hasMore = items.length > DEFAULT_VISIBLE_MEMOS
  const safeExternalUrl = sanitizeExternalHttpUrl(externalUrl)

  return (
    <SpotlightCard
      glowColor="rgba(129, 140, 248, 0.08)"
      className="h-full rounded-[28px] border border-white/[0.07] bg-zinc-900/45 p-6 backdrop-blur-md"
    >
      <div id="quick-memo" className="flex h-full flex-col">
        {/* 顶部标题栏 */}
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-white/[0.08] bg-white/[0.03] text-indigo-300/90">
              <FiFeather className="h-4 w-4" />
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="text-sm font-semibold tracking-wide text-white">
                Memos 随手记
              </h3>
              {!loading && !loadError && (
                <span className="inline-flex items-center gap-1.5 text-[11px] font-mono tabular-nums text-zinc-500">
                  <span className="h-1.5 w-1.5 rounded-full bg-teal-400/80" />
                  近 {items.length} 条
                </span>
              )}
            </div>
          </div>

          <button
            type="button"
            onClick={() => void loadMemos()}
            disabled={loading}
            aria-label="刷新随记"
            className="inline-flex h-8 w-8 items-center justify-center rounded-xl border border-white/[0.08] bg-white/[0.02] text-zinc-400 transition-colors hover:border-white/20 hover:text-zinc-100 disabled:opacity-50"
          >
            <FiRefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
          </button>
        </div>

        {/* 快速记录输入区（克制单层，去掉内嵌胶囊套盒） */}
        <div className="mt-5 rounded-xl border border-white/[0.07] bg-zinc-950/50 px-3.5 py-2.5 transition-colors focus-within:border-indigo-400/35">
          <textarea
            ref={textareaRef}
            value={draft}
            onChange={e => setDraft(e.target.value)}
            onKeyDown={handleKeyDown}
            rows={2}
            maxLength={MAX_MEMO_LENGTH}
            placeholder="记一条灵感、工程进展或待办… 支持 #标签（⌘Enter 发送）"
            className="w-full resize-none bg-transparent text-xs leading-relaxed text-zinc-100 placeholder:text-zinc-600 focus:outline-none"
          />

          <div className="mt-2 flex flex-wrap items-center justify-between gap-2 border-t border-white/[0.06] pt-2">
            <div className="inline-flex items-center gap-1">
              <button
                type="button"
                onClick={() => setVisibility('PRIVATE')}
                className={`inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] transition-colors ${
                  visibility === 'PRIVATE'
                    ? 'bg-white/[0.08] text-zinc-100'
                    : 'text-zinc-500 hover:text-zinc-300'
                }`}
              >
                <FiLock className="h-2.5 w-2.5" />
                私密
              </button>
              <button
                type="button"
                onClick={() => setVisibility('PUBLIC')}
                className={`inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] transition-colors ${
                  visibility === 'PUBLIC'
                    ? 'bg-teal-500/15 text-teal-300'
                    : 'text-zinc-500 hover:text-zinc-300'
                }`}
              >
                <FiGlobe className="h-2.5 w-2.5" />
                公开
              </button>
            </div>

            <div className="flex items-center gap-2.5">
              {draft.length > 0 && (
                <span className="font-mono text-[10px] tabular-nums text-zinc-600">
                  {draft.length}/{MAX_MEMO_LENGTH}
                </span>
              )}
              {justPosted && (
                <span className="inline-flex items-center gap-1 text-[11px] text-teal-300/90">
                  <FiCheck className="h-3 w-3" />
                  已记录
                </span>
              )}
              <button
                type="button"
                onClick={() => void submitMemo()}
                disabled={submitting || !draft.trim()}
                className="inline-flex items-center gap-1.5 rounded-lg border border-indigo-400/25 bg-indigo-500/15 px-3 py-1 text-[11px] font-medium text-indigo-200 transition-colors hover:border-indigo-400/40 hover:bg-indigo-500/25 disabled:cursor-not-allowed disabled:opacity-40"
              >
                <FiSend className="h-3 w-3" />
                {submitting ? '写入中…' : '记录'}
              </button>
            </div>
          </div>

          {submitError && (
            <p className="mt-2 text-[11px] text-rose-300/90">{submitError}</p>
          )}
        </div>

        {/* 最近随记列表（去盒化：极细分隔线 + hover 微弱底色） */}
        {loadError && (
          <p className="mt-4 rounded-xl border border-rose-400/20 bg-rose-500/[0.06] px-3 py-2 text-[11px] text-rose-300/90">
            {loadError}
          </p>
        )}

        <div className="mt-3 flex flex-1 flex-col">
          {loading && items.length === 0 ? (
            <div className="divide-y divide-white/[0.06]">
              {[0, 1, 2, 3].map(i => (
                <div key={i} className="space-y-2 py-3.5">
                  <div className="h-3 w-5/6 animate-pulse rounded bg-white/[0.05]" />
                  <div className="h-2.5 w-1/3 animate-pulse rounded bg-white/[0.03]" />
                </div>
              ))}
            </div>
          ) : items.length === 0 ? (
            <div className="flex flex-1 items-center justify-center py-8">
              <p className="text-xs font-light text-zinc-600">暂无近期随记</p>
            </div>
          ) : (
            <ul className="divide-y divide-white/[0.06]">
              {visibleItems.map(memo => (
                <li
                  key={memo.name}
                  className="-mx-2 px-2 py-3 transition-colors hover:bg-white/[0.025]"
                >
                  <p
                    className={`${
                      showAll ? 'line-clamp-3' : 'line-clamp-2'
                    } whitespace-pre-wrap break-words text-[13px] font-light leading-relaxed text-zinc-200`}
                  >
                    {memo.content}
                  </p>
                  <div className="mt-1.5 flex flex-wrap items-center justify-between gap-2 text-[10px]">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={
                          memo.visibility === 'PUBLIC'
                            ? 'text-teal-300/85'
                            : 'text-zinc-500'
                        }
                      >
                        {memo.visibility === 'PUBLIC' ? '公开' : '私密'}
                      </span>
                      {memo.tags.slice(0, 3).map(tag => (
                        <span key={tag} className="text-indigo-300/75">
                          #{tag}
                        </span>
                      ))}
                    </div>
                    <span className="font-mono tabular-nums text-zinc-600">
                      {formatMemoTime(memo.createTime)}
                    </span>
                  </div>
                </li>
              ))}
            </ul>
          )}

          {/* 柔和底栏：平衡左右高度并提供展开/跳转入口 */}
          {(hasMore || safeExternalUrl || items.length > 0) && (
            <div className="mt-auto flex items-center justify-between gap-3 border-t border-white/[0.06] pt-3.5 text-[11px] text-zinc-500">
              <span className="font-mono tabular-nums text-zinc-500">
                {hasMore && !showAll
                  ? `已展示 ${visibleItems.length} / ${items.length} 条`
                  : `共 ${items.length} 条近期随记`}
              </span>
              <div className="flex items-center gap-3">
                {hasMore && (
                  <button
                    type="button"
                    onClick={() => setShowAll(prev => !prev)}
                    className="text-indigo-300/90 transition-colors hover:text-indigo-200"
                  >
                    {showAll ? '收起' : `查看全部 (${items.length})`}
                  </button>
                )}
                {safeExternalUrl && (
                  <a
                    href={safeExternalUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-zinc-400 transition-colors hover:text-zinc-200"
                  >
                    <span>打开 Memos</span>
                    <FiArrowUpRight className="h-3 w-3" />
                  </a>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </SpotlightCard>
  )
}
