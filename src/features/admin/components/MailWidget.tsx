'use client'

import { useCallback, useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import {
  FiAlertTriangle,
  FiArrowRight,
  FiMail,
  FiRefreshCw,
  FiShield,
} from 'react-icons/fi'
import { useOwnerSession } from '@/shared/auth/OwnerSessionProvider'
import { SpotlightCard } from '@/shared/ui/SpotlightCard'
import { formatMemosTimestamp } from '@/shared/date/formatMemosTime'
import type {
  AdminMailResponse,
  MailProvider,
} from '@/features/admin/types'

const PROVIDER_LABELS: Record<MailProvider, string> = {
  gmail: 'Gmail',
  qq: 'QQ',
  '163': '163',
  custom: 'IMAP',
}

export function sanitizeMailAppUrl(raw?: string | null): string | null {
  const trimmed = raw?.trim()
  if (!trimmed) return null
  try {
    const parsed = new URL(trimmed)
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return null
    }
    if (parsed.username || parsed.password) {
      return null
    }
    return `${parsed.origin}${parsed.pathname}`.replace(/\/$/, '')
  } catch {
    return null
  }
}

export function formatMailAppHost(url: string): string {
  try {
    return new URL(url).host || 'mail.pgdream.cn'
  } catch {
    return 'mail.pgdream.cn'
  }
}

function formatMailTimestamp(raw: string | null): string {
  const parsed = formatMemosTimestamp(raw)
  if (!parsed) return '—'
  const shortDate = parsed.dateKey.slice(5).replace('-', '.')
  return parsed.timeLabel ? `${shortDate} ${parsed.timeLabel}` : shortDate
}

export interface MailWidgetProps {
  initialConfigured?: boolean
  externalUrl?: string | null
  initialData?: AdminMailResponse | null
  initialError?: string | null
}

export function MailWidget({
  initialConfigured,
  externalUrl,
  initialData,
  initialError,
}: MailWidgetProps) {
  const router = useRouter()
  const { setIsOwner } = useOwnerSession()

  const [data, setData] = useState<AdminMailResponse | null>(() => {
    if (initialData !== undefined) return initialData
    if (initialConfigured === false) return { configured: false }
    return null
  })
  const [loading, setLoading] = useState(
    initialData !== undefined || initialError !== undefined
      ? false
      : initialConfigured !== false
  )
  const [error, setError] = useState<string | null>(initialError ?? null)

  const loadMail = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const res = await fetch('/api/admin/mail', { cache: 'no-store' })
      if (res.status === 401 || res.status === 403) {
        setIsOwner(false)
        router.push('/admin/login')
        return
      }
      const json = (await res.json().catch(() => null)) as AdminMailResponse | null
      if (res.ok && json) {
        setData(json)
        setError(json.error ?? null)
        return
      }
      if (json) {
        setData(prev => ({
          configured: json.configured ?? true,
          mailAppUrl: json.mailAppUrl ?? prev?.mailAppUrl ?? null,
          summary: prev?.summary ?? null,
          error: json.error,
        }))
        setError(json.error ?? `邮件摘要加载失败（${res.status}）`)
      } else {
        setError(
          res.status === 504
            ? '连接邮件服务超时，请稍后重试'
            : `邮件摘要加载失败（${res.status}）`
        )
      }
    } catch {
      setError('无法连接邮件摘要接口')
    } finally {
      setLoading(false)
    }
  }, [router, setIsOwner])

  useEffect(() => {
    if (
      initialConfigured === false ||
      initialData !== undefined ||
      initialError !== undefined
    ) {
      return
    }
    let cancelled = false
    fetch('/api/admin/mail', { cache: 'no-store' })
      .then(async res => {
        if (cancelled) return
        if (res.status === 401 || res.status === 403) {
          setIsOwner(false)
          router.push('/admin/login')
          return
        }
        const json = (await res.json().catch(() => null)) as AdminMailResponse | null
        if (cancelled) return
        if (res.ok && json) {
          setData(json)
          setError(json.error ?? null)
        } else if (json) {
          setData({
            configured: json.configured ?? true,
            mailAppUrl: json.mailAppUrl ?? null,
            summary: null,
            error: json.error,
          })
          setError(json.error ?? `邮件摘要加载失败（${res.status}）`)
        } else {
          setError(
            res.status === 504
              ? '连接邮件服务超时，请稍后重试'
              : `邮件摘要加载失败（${res.status}）`
          )
        }
      })
      .catch(() => {
        if (!cancelled) setError('无法连接邮件摘要接口')
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [initialConfigured, initialData, initialError, router, setIsOwner])

  if (data && !data.configured) {
    return (
      <div className="flex h-full flex-col justify-between rounded-[28px] border border-dashed border-white/10 bg-zinc-900/25 p-6 backdrop-blur-md">
        <div>
          <div className="mb-4 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-white/[0.08] bg-white/[0.03] text-zinc-400">
                <FiMail className="h-4 w-4" />
              </div>
              <h3 className="text-sm font-semibold tracking-wide text-zinc-200">
                邮件雷达
              </h3>
            </div>
            <span className="text-[11px] text-zinc-600">未配置</span>
          </div>
          <p className="text-xs font-light leading-relaxed text-zinc-500">
            在服务端配置邮件服务地址与摘要服务令牌后，即可实时聚合多邮箱未读数、源头拦截退订态势与最近收件。
          </p>
        </div>
        <p className="mt-4 w-fit rounded-lg border border-white/[0.06] bg-zinc-950/60 px-2.5 py-1 font-mono text-[10px] text-zinc-400">
          配置 PRIVATE_MAIL_URL 与 PRIVATE_MAIL_SUMMARY_TOKEN 后启用
        </p>
      </div>
    )
  }

  const summary = data?.summary ?? null
  const safeMailAppUrl = sanitizeMailAppUrl(data?.mailAppUrl ?? externalUrl)
  const mailAppHost = safeMailAppUrl ? formatMailAppHost(safeMailAppUrl) : null
  const highlights = summary?.latestHighlights.slice(0, 5) ?? []
  const providers = summary?.accounts.providers ?? []
  const generatedTime = formatMemosTimestamp(summary?.generatedAt ?? null)

  return (
    <SpotlightCard
      glowColor="rgba(129, 140, 248, 0.08)"
      className="h-full rounded-[28px] border border-white/[0.07] bg-zinc-900/45 p-6 backdrop-blur-md"
    >
      <div className="flex h-full flex-col">
        {/* 头部 */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-white/[0.08] bg-white/[0.03] text-indigo-300/90">
              <FiMail className="h-4 w-4" />
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="text-sm font-semibold tracking-wide text-white">
                邮件雷达
              </h3>
              {!loading && summary && (
                <span className="inline-flex items-center gap-1.5 text-[11px] text-zinc-400">
                  <span
                    className={`h-1.5 w-1.5 rounded-full ${
                      summary.accounts.error > 0
                        ? 'bg-rose-400/85'
                        : 'bg-teal-400/85'
                    }`}
                  />
                  {summary.accounts.error > 0
                    ? `${summary.accounts.error} 个邮箱异常`
                    : '源头防护运行中'}
                </span>
              )}
              {providers.length > 0 && (
                <div className="hidden items-center gap-1.5 sm:flex">
                  {providers.map(provider => (
                    <span
                      key={provider}
                      className="rounded-full border border-white/[0.07] bg-white/[0.02] px-2 py-0.5 font-mono text-[10px] text-zinc-400"
                    >
                      {PROVIDER_LABELS[provider]}
                    </span>
                  ))}
                </div>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2">
            {safeMailAppUrl && mailAppHost && (
              <a
                href={safeMailAppUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 rounded-xl border border-white/[0.08] bg-white/[0.02] px-3 py-1.5 text-[11px] text-zinc-300 transition-colors hover:border-white/20 hover:text-white"
              >
                <span>前往 {mailAppHost}</span>
                <FiArrowRight className="h-3 w-3" />
              </a>
            )}
            <button
              type="button"
              onClick={() => void loadMail()}
              disabled={loading}
              aria-label="刷新邮件摘要"
              className="inline-flex h-8 w-8 items-center justify-center rounded-xl border border-white/[0.08] bg-white/[0.02] text-zinc-400 transition-colors hover:border-white/20 hover:text-zinc-100 disabled:opacity-50"
            >
              <FiRefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            </button>
          </div>
        </div>

        {error && (
          <p className="mt-4 rounded-xl border border-rose-400/20 bg-rose-500/[0.06] px-3 py-2 text-[11px] text-rose-300/90">
            {error}
          </p>
        )}

        {loading && !summary ? (
          <div className="mt-5 flex flex-1 flex-col gap-4">
            <div className="grid grid-cols-2 divide-x divide-white/[0.06] border-y border-white/[0.06] py-3.5 sm:grid-cols-4">
              {[0, 1, 2, 3].map(i => (
                <div key={i} className="space-y-2 px-3 first:pl-0">
                  <div className="h-2.5 w-14 animate-pulse rounded bg-white/[0.05]" />
                  <div className="h-5 w-16 animate-pulse rounded bg-white/[0.06]" />
                </div>
              ))}
            </div>
            <div className="divide-y divide-white/[0.06]">
              {[0, 1, 2].map(i => (
                <div key={i} className="flex items-center justify-between gap-4 py-3">
                  <div className="h-3 w-1/4 animate-pulse rounded bg-white/[0.05]" />
                  <div className="h-3 flex-1 animate-pulse rounded bg-white/[0.04]" />
                  <div className="h-2.5 w-16 animate-pulse rounded bg-white/[0.03]" />
                </div>
              ))}
            </div>
          </div>
        ) : summary ? (
          <div className="mt-5 flex flex-1 flex-col">
            {/* 1. 核心四列指标带（细线分隔，去盒中盒） */}
            <div className="grid grid-cols-2 border-y border-white/[0.06] sm:grid-cols-4 sm:divide-x sm:divide-white/[0.06]">
              <div className="border-b border-r border-white/[0.06] py-3.5 pr-4 sm:border-b-0 sm:border-r-0">
                <p className="text-[11px] text-zinc-500">绑定邮箱</p>
                <p className="mt-1.5 font-mono text-lg font-semibold tabular-nums text-zinc-100">
                  {summary.accounts.total}
                  <span className="ml-1.5 text-xs font-normal text-zinc-500">
                    ({summary.accounts.connected} 在线)
                  </span>
                </p>
                <p
                  className={`mt-1 text-[10px] ${
                    summary.accounts.error > 0 ? 'text-rose-300/90' : 'text-zinc-600'
                  }`}
                >
                  {summary.accounts.error > 0 ? (
                    <span className="inline-flex items-center gap-1">
                      <FiAlertTriangle className="h-2.5 w-2.5" />
                      {summary.accounts.error} 个同步异常
                    </span>
                  ) : providers.length > 0 ? (
                    providers.map(p => PROVIDER_LABELS[p]).join(' · ')
                  ) : (
                    '尚未绑定账号'
                  )}
                </p>
              </div>

              <div className="border-b border-white/[0.06] py-3.5 pl-4 sm:border-b-0 sm:px-4">
                <p className="text-[11px] text-zinc-500">未读邮件</p>
                <p
                  className={`mt-1.5 font-mono text-lg font-semibold tabular-nums ${
                    summary.inbox.unreadTotal > 0
                      ? 'text-indigo-300'
                      : 'text-zinc-100'
                  }`}
                >
                  {summary.inbox.unreadTotal}
                </p>
                <p className="mt-1 font-mono text-[10px] tabular-nums text-zinc-600">
                  重要 {summary.inbox.unreadImportant} · 今日收件 {summary.inbox.todayReceived}
                </p>
              </div>

              <div className="border-r border-white/[0.06] py-3.5 pr-4 sm:border-r-0 sm:px-4">
                <p className="text-[11px] text-zinc-500">源头已拦截</p>
                <p className="mt-1.5 font-mono text-lg font-semibold tabular-nums text-teal-300/90">
                  {summary.shield.blocked7d}
                </p>
                <p className="mt-1 font-mono text-[10px] tabular-nums text-zinc-600">
                  今日 {summary.shield.blockedToday} · 规则 {summary.shield.activeRules} 条
                </p>
              </div>

              <div className="py-3.5 pl-4">
                <p className="text-[11px] text-zinc-500">源头已退订</p>
                <p className="mt-1.5 font-mono text-lg font-semibold tabular-nums text-zinc-100">
                  {summary.shield.unsubscribedTotal}
                </p>
                <p className="mt-1 font-mono text-[10px] tabular-nums text-zinc-600">
                  高噪发件源 {summary.shield.noisySendersCount} 个
                </p>
              </div>
            </div>

            {/* 2. 最近 5 封邮件发件人与主题预览（纯 React 文本渲染防 XSS） */}
            <div className="pt-4">
              <div className="mb-2 flex items-center justify-between">
                <span className="text-xs font-medium text-zinc-400">最近收件</span>
                <span className="font-mono text-[10px] tabular-nums text-zinc-600">
                  近 {highlights.length} 封
                </span>
              </div>

              {highlights.length === 0 ? (
                <p className="py-6 text-center text-xs font-light text-zinc-600">
                  暂无近期收件
                </p>
              ) : (
                <ul className="divide-y divide-white/[0.06]">
                  {highlights.map(item => (
                    <li
                      key={item.id}
                      className="-mx-2 flex flex-col gap-1 px-2 py-2.5 transition-colors hover:bg-white/[0.025] sm:flex-row sm:items-center sm:gap-3"
                    >
                      <div className="flex min-w-0 items-center gap-2 sm:w-48 sm:shrink-0">
                        <span
                          aria-label={item.isUnread ? '未读' : '已读'}
                          className={`h-1.5 w-1.5 shrink-0 rounded-full ${
                            item.isUnread ? 'bg-indigo-400' : 'bg-zinc-700'
                          }`}
                        />
                        <span className="shrink-0 rounded border border-white/[0.07] bg-white/[0.02] px-1.5 py-0.5 font-mono text-[10px] text-zinc-400">
                          {PROVIDER_LABELS[item.provider]}
                        </span>
                        <span
                          className={`truncate text-xs ${
                            item.isUnread
                              ? 'font-medium text-zinc-100'
                              : 'font-light text-zinc-300'
                          }`}
                        >
                          {item.senderName}
                        </span>
                      </div>

                      <p
                        className={`min-w-0 flex-1 truncate text-xs ${
                          item.isUnread
                            ? 'font-normal text-zinc-200'
                            : 'font-light text-zinc-400'
                        }`}
                      >
                        {item.subject}
                      </p>

                      <span className="shrink-0 font-mono text-[10px] tabular-nums text-zinc-600">
                        {formatMailTimestamp(item.receivedAt)}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            {/* 3. 柔和底栏 */}
            <div className="mt-auto flex flex-wrap items-center justify-between gap-3 border-t border-white/[0.06] pt-3.5 text-[11px] text-zinc-500">
              <span className="inline-flex items-center gap-1.5 font-mono text-[10px] tabular-nums text-zinc-500">
                <FiShield className="h-3 w-3 text-teal-300/80" />
                {generatedTime
                  ? `更新于 ${generatedTime.fullLabel}`
                  : '源头防垃圾摘要已同步'}
              </span>
              <span className="font-mono text-[10px] tabular-nums text-zinc-600">
                已启用 {summary.shield.activeRules} 条源头规则 · 7 日拦截 {summary.shield.blocked7d} 封
              </span>
            </div>
          </div>
        ) : (
          <div className="mt-5 flex flex-1 flex-col items-center justify-center border-t border-white/[0.06] py-8 text-center">
            <p className="text-xs font-light text-zinc-500">
              暂未获取到邮件摘要，请稍后刷新重试
            </p>
          </div>
        )}
      </div>
    </SpotlightCard>
  )
}
