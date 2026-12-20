'use client'

import { useCallback, useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import {
  FiAlertTriangle,
  FiCreditCard,
  FiPieChart,
  FiRefreshCw,
} from 'react-icons/fi'
import { useOwnerSession } from '@/shared/auth/OwnerSessionProvider'
import { SpotlightCard } from '@/shared/ui/SpotlightCard'
import { fetchAdminJson } from '@/features/admin/hooks/useAdminResource'
import type { BeeCountResponse } from '@/features/admin/types'

const CURRENCY_SYMBOLS: Record<string, string> = {
  CNY: '¥',
  USD: '$',
  EUR: '€',
  GBP: '£',
  JPY: '¥',
  HKD: 'HK$',
}

// 资产配置堆叠条与图例统一使用克制的蓝紫/青灰/柔青色板，避免上游亮黄/洋红破坏暗黑炭黑质感
const ALLOCATION_PALETTE = [
  '#818cf8', // indigo-400
  '#5eead4', // teal-300
  '#94a3b8', // slate-400
  '#a78bfa', // violet-400
  '#64748b', // slate-500
  '#71717a', // zinc-500
] as const

function getAllocationColor(index: number): string {
  return ALLOCATION_PALETTE[index % ALLOCATION_PALETTE.length]
}

function formatMoney(amount: number, currency = 'CNY', signed = false): string {
  const symbol = CURRENCY_SYMBOLS[currency.toUpperCase()] ?? `${currency} `
  const abs = Math.abs(amount)
  const formatted = abs.toLocaleString('zh-CN', {
    minimumFractionDigits: abs >= 10000 ? 0 : 2,
    maximumFractionDigits: 2,
  })
  if (amount < 0) return `-${symbol}${formatted}`
  if (signed && amount > 0) return `+${symbol}${formatted}`
  return `${symbol}${formatted}`
}

export function BeeCountWidget({ initialConfigured }: { initialConfigured?: boolean } = {}) {
  const router = useRouter()
  const { setIsOwner } = useOwnerSession()

  const [data, setData] = useState<BeeCountResponse | null>(
    initialConfigured === false ? { configured: false } : null
  )
  const [loading, setLoading] = useState(initialConfigured !== false)
  const [error, setError] = useState<string | null>(null)

  const loadBeeCount = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const result = await fetchAdminJson('/api/admin/beecount', router, () => setIsOwner(false))
      if (result.kind === 'ok') {
        setData(result.json as BeeCountResponse)
      } else if (result.kind === 'http') {
        setError(`账务数据加载失败（${result.status}）`)
      }
    } catch {
      setError('无法连接 BeeCount 接口')
    } finally {
      setLoading(false)
    }
  }, [router, setIsOwner])

  useEffect(() => {
    if (initialConfigured === false) {
      return
    }
    let cancelled = false
    fetchAdminJson('/api/admin/beecount', router, () => setIsOwner(false))
      .then(result => {
        if (cancelled) return
        if (result.kind === 'ok') {
          setData(result.json as BeeCountResponse)
          setError(null)
        } else if (result.kind === 'http') {
          setError(`账务数据加载失败（${result.status}）`)
        }
      })
      .catch(() => {
        if (!cancelled) setError('无法连接 BeeCount 接口')
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [initialConfigured, router, setIsOwner])

  if (data && !data.configured) {
    return (
      <div className="flex h-full flex-col justify-between rounded-[28px] border border-dashed border-white/10 bg-zinc-900/25 p-6 backdrop-blur-md">
        <div>
          <div className="mb-4 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-white/[0.08] bg-white/[0.03] text-zinc-400">
                <FiCreditCard className="h-4 w-4" />
              </div>
              <h3 className="text-sm font-semibold tracking-wide text-zinc-200">
                BeeCount 账务雷达
              </h3>
            </div>
            <span className="text-[11px] text-zinc-600">未配置</span>
          </div>
          <p className="text-xs font-light leading-relaxed text-zinc-500">
            在服务端配置 BeeCount 地址与只读 API 令牌（api:read）后，即可实时呈现本月收支、净资产与资产配置偏离度。
          </p>
        </div>
        <p className="mt-4 w-fit rounded-lg border border-white/[0.06] bg-zinc-950/60 px-2.5 py-1 font-mono text-[10px] text-zinc-400">
          配置 PRIVATE_BEECOUNT_URL 与 PRIVATE_BEECOUNT_TOKEN 后启用
        </p>
      </div>
    )
  }

  const summary = data?.summary ?? null
  const analytics = data?.analytics ?? null
  const allocation = data?.assetAllocation ?? null
  const currency = allocation?.baseCurrency ?? summary?.currency ?? 'CNY'
  const partialErrorValues = Object.values(data?.partialErrors ?? {}).filter(Boolean)
  const visibleSlices = allocation?.configured ? allocation.slices.slice(0, 6) : []

  return (
    <SpotlightCard
      glowColor="rgba(129, 140, 248, 0.08)"
      className="h-full rounded-[28px] border border-white/[0.07] bg-zinc-900/45 p-6 backdrop-blur-md"
    >
      <div className="flex h-full flex-col">
        {/* 头部 */}
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-white/[0.08] bg-white/[0.03] text-indigo-300/90">
              <FiCreditCard className="h-4 w-4" />
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="text-sm font-semibold tracking-wide text-white">
                BeeCount 账务雷达
              </h3>
              {analytics?.period && (
                <span className="rounded-full border border-white/[0.08] bg-white/[0.03] px-2 py-0.5 font-mono text-[10px] tabular-nums text-zinc-400">
                  {analytics.period}
                </span>
              )}
            </div>
          </div>

          <button
            type="button"
            onClick={() => void loadBeeCount()}
            disabled={loading}
            aria-label="刷新账务数据"
            className="inline-flex h-8 w-8 items-center justify-center rounded-xl border border-white/[0.08] bg-white/[0.02] text-zinc-400 transition-colors hover:border-white/20 hover:text-zinc-100 disabled:opacity-50"
          >
            <FiRefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
          </button>
        </div>

        {error && (
          <p className="mt-4 rounded-xl border border-rose-400/20 bg-rose-500/[0.06] px-3 py-2 text-[11px] text-rose-300/90">
            {error}
          </p>
        )}

        {loading && !data ? (
          <div className="mt-5 flex flex-1 flex-col gap-4">
            <div className="grid grid-cols-3 divide-x divide-white/[0.06] border-y border-white/[0.06] py-3.5">
              {[0, 1, 2].map(i => (
                <div key={i} className="space-y-2 px-3 first:pl-0">
                  <div className="h-2.5 w-12 animate-pulse rounded bg-white/[0.05]" />
                  <div className="h-5 w-20 animate-pulse rounded bg-white/[0.06]" />
                </div>
              ))}
            </div>
            <div className="space-y-3 py-2">
              {[0, 1, 2].map(i => (
                <div key={i} className="h-4 animate-pulse rounded bg-white/[0.04]" />
              ))}
            </div>
            <div className="mt-auto border-t border-white/[0.06] pt-4">
              <div className="h-2.5 w-full animate-pulse rounded-full bg-white/[0.05]" />
            </div>
          </div>
        ) : (
          <div className="mt-5 flex flex-1 flex-col">
            {/* 1. 统一 3 列 KPI 指标带（细竖线分隔，去盒中盒） */}
            {analytics && (
              <div className="grid grid-cols-1 divide-y divide-white/[0.06] border-y border-white/[0.06] sm:grid-cols-3 sm:divide-x sm:divide-y-0">
                <div className="py-3.5 sm:pr-4">
                  <p className="text-[11px] text-zinc-500">本月支出</p>
                  <p className="mt-1.5 font-mono text-lg font-semibold tabular-nums text-zinc-100">
                    {formatMoney(analytics.expenseTotal, currency)}
                  </p>
                  <p className="mt-1 font-mono text-[10px] tabular-nums text-zinc-600">
                    {analytics.transactionCount} 笔 · {analytics.distinctDays} 天
                  </p>
                </div>

                <div className="py-3.5 sm:px-4">
                  <p className="text-[11px] text-zinc-500">本月收入</p>
                  <p className="mt-1.5 font-mono text-lg font-semibold tabular-nums text-teal-300/90">
                    {formatMoney(analytics.incomeTotal, currency)}
                  </p>
                  <p className="mt-1 text-[10px] text-zinc-600">已排除不计收支</p>
                </div>

                <div className="py-3.5 sm:pl-4">
                  <p className="text-[11px] text-zinc-500">本月结余</p>
                  <p
                    className={`mt-1.5 font-mono text-lg font-semibold tabular-nums ${
                      analytics.netBalance >= 0 ? 'text-zinc-100' : 'text-rose-400/90'
                    }`}
                  >
                    {formatMoney(analytics.netBalance, currency, true)}
                  </p>
                  <p className="mt-1 text-[10px] text-zinc-600">净现金流</p>
                </div>
              </div>
            )}

            {/* 2. 账本 / 账户 / 净资产摘要行（扁平细分隔线） */}
            {summary && (
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/[0.06] py-3 text-xs">
                <div className="flex flex-wrap items-center gap-2.5 text-zinc-400">
                  <span>
                    账本{' '}
                    <strong className="font-mono font-medium tabular-nums text-zinc-200">
                      {summary.ledgerCount}
                    </strong>
                  </span>
                  {summary.accountCount !== null && (
                    <>
                      <span className="text-zinc-700">·</span>
                      <span>
                        账户{' '}
                        <strong className="font-mono font-medium tabular-nums text-zinc-200">
                          {summary.accountCount}
                        </strong>
                      </span>
                    </>
                  )}
                  <span className="text-zinc-700">·</span>
                  <span>
                    累计{' '}
                    <strong className="font-mono font-medium tabular-nums text-zinc-200">
                      {summary.totalTransactions.toLocaleString('zh-CN')}
                    </strong>{' '}
                    笔
                  </span>
                </div>

                <div className="flex items-baseline gap-2">
                  <span className="text-[11px] text-zinc-500">净资产</span>
                  <span
                    className={`font-mono text-sm font-semibold tabular-nums ${
                      summary.netWorth !== null && summary.netWorth < 0
                        ? 'text-rose-400/90'
                        : 'text-white'
                    }`}
                  >
                    {summary.netWorth !== null
                      ? formatMoney(summary.netWorth, summary.currency)
                      : allocation && allocation.total > 0
                        ? formatMoney(allocation.total, allocation.baseCurrency)
                        : summary.multiCurrency
                          ? '多币种'
                          : '—'}
                  </span>
                </div>
              </div>
            )}

            {/* 3. 本月支出 Top 分类（纵向通栏，去内层卡片壳） */}
            <div className="py-4">
              <div className="mb-3 flex items-center justify-between">
                <p className="text-xs font-medium text-zinc-400">本月支出 Top 分类</p>
                {analytics && analytics.topCategories.length > 0 && (
                  <span className="font-mono text-[10px] tabular-nums text-zinc-600">
                    前 {Math.min(5, analytics.topCategories.length)} 项
                  </span>
                )}
              </div>

              {analytics && analytics.topCategories.length > 0 ? (
                <ul className="space-y-2.5">
                  {analytics.topCategories.slice(0, 5).map(cat => (
                    <li key={cat.id ?? cat.name} className="space-y-1.5">
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span className="truncate text-zinc-300">{cat.name}</span>
                        <span className="shrink-0 font-mono text-[11px] tabular-nums text-zinc-300">
                          {formatMoney(cat.total, currency)}
                          <span className="ml-2 text-zinc-500">{cat.pct.toFixed(0)}%</span>
                        </span>
                      </div>
                      <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/[0.05]">
                        <div
                          className="h-full rounded-full bg-linear-to-r from-indigo-400/80 via-indigo-300/65 to-slate-400/55"
                          style={{ width: `${Math.min(100, Math.max(3, cat.pct))}%` }}
                        />
                      </div>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="py-4 text-center text-xs font-light text-zinc-600">
                  本月暂无支出记录
                </p>
              )}
            </div>

            {/* 4. 底部资产配置：通栏横向堆叠比例条 + 三列图例（去内层卡片壳） */}
            <div className="mt-auto border-t border-white/[0.06] pt-4">
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-xs font-medium text-zinc-400">
                  <FiPieChart className="h-3.5 w-3.5 text-zinc-500" />
                  资产配置
                </span>
                {allocation?.configured && (
                  <span
                    className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] ${
                      allocation.needsRebalance
                        ? 'border-rose-400/25 bg-rose-500/10 text-rose-300/90'
                        : 'border-teal-400/25 bg-teal-500/10 text-teal-300/90'
                    }`}
                  >
                    {allocation.needsRebalance && <FiAlertTriangle className="h-2.5 w-2.5" />}
                    {allocation.needsRebalance && allocation.maxDriftPct !== null
                      ? `偏离 ${allocation.maxDriftPct.toFixed(1)}%`
                      : '配置均衡'}
                  </span>
                )}
              </div>

              {visibleSlices.length > 0 ? (
                <>
                  {/* 横向堆叠比例条 */}
                  <div
                    role="img"
                    aria-label="资产配置比例条"
                    className="mt-3 flex h-2.5 w-full gap-[2px] overflow-hidden rounded-full bg-white/[0.05]"
                  >
                    {visibleSlices.map((slice, idx) => {
                      if (slice.actualPct <= 0) return null
                      const color = getAllocationColor(idx)
                      return (
                        <div
                          key={slice.id}
                          title={`${slice.name} ${slice.actualPct.toFixed(1)}%`}
                          className="h-full min-w-[3px] shrink first:rounded-l-full last:rounded-r-full transition-all"
                          style={{
                            width: `${slice.actualPct}%`,
                            backgroundColor: color,
                            opacity: 0.85,
                          }}
                        />
                      )
                    })}
                  </div>

                  {/* 三列紧凑图例 */}
                  <div className="mt-3.5 grid grid-cols-2 gap-x-4 gap-y-2 sm:grid-cols-3">
                    {visibleSlices.map((slice, idx) => {
                      const color = getAllocationColor(idx)
                      return (
                        <div key={slice.id} className="min-w-0 space-y-0.5">
                          <div className="flex items-center gap-1.5">
                            <span
                              className="h-1.5 w-1.5 shrink-0 rounded-full"
                              style={{ backgroundColor: color }}
                            />
                            <span className="truncate text-[11px] text-zinc-300">
                              {slice.name}
                            </span>
                          </div>
                          <div className="flex items-center gap-1.5 pl-3 font-mono text-[11px] tabular-nums">
                            <span className="text-zinc-200">{slice.actualPct.toFixed(1)}%</span>
                            {slice.diffPct !== null && (
                              <span
                                className={
                                  Math.abs(slice.diffPct) >= 5
                                    ? 'text-rose-300/90'
                                    : 'text-zinc-500'
                                }
                              >
                                {slice.diffPct > 0 ? '+' : ''}
                                {slice.diffPct.toFixed(1)}%
                              </span>
                            )}
                          </div>
                        </div>
                      )
                    })}
                  </div>

                  {allocation && allocation.warningCount > 0 && (
                    <p className="mt-2.5 text-[11px] text-rose-300/85">
                      {allocation.warningCount} 项持仓超额告警待核对
                    </p>
                  )}
                </>
              ) : (
                <p className="py-4 text-center text-xs font-light text-zinc-600">
                  尚未配置资产目标占比
                </p>
              )}
            </div>

            {partialErrorValues.length > 0 && (
              <p className="mt-3 rounded-xl border border-rose-400/20 bg-rose-500/[0.06] px-3 py-2 text-[11px] text-rose-300/85">
                部分子模块暂不可用：{partialErrorValues.join(' · ')}
              </p>
            )}
          </div>
        )}
      </div>
    </SpotlightCard>
  )
}
