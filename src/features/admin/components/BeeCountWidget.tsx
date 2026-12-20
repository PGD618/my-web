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
              <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-amber-500/20 bg-amber-500/10 text-amber-400">
                <FiCreditCard className="h-4 w-4" />
              </div>
              <div>
                <h3 className="text-sm font-semibold tracking-wide text-zinc-200">
                  BeeCount 账务雷达
                </h3>
                <p className="text-[10px] font-mono uppercase tracking-[0.18em] text-zinc-600">
                  Monthly Pulse &amp; Asset Allocation
                </p>
              </div>
            </div>
            <span className="text-[10px] font-mono uppercase tracking-[0.16em] text-zinc-600">
              Unconfigured
            </span>
          </div>
          <p className="text-xs font-light leading-relaxed text-zinc-500">
            在服务端配置 BeeCount 地址与只读 API 令牌（api:read）后，即可实时呈现本月收支、净资产与资产配置偏离度。
          </p>
        </div>
        <p className="mt-4 w-fit rounded-lg border border-white/5 bg-zinc-950/70 px-2.5 py-1 font-mono text-[10px] text-zinc-400">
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

  return (
    <SpotlightCard
      glowColor="rgba(245, 158, 11, 0.1)"
      className="h-full min-h-[340px] rounded-[28px] border border-white/[0.07] bg-zinc-900/45 p-6 backdrop-blur-md"
    >
      <div className="flex flex-col gap-5">
        {/* 头部 */}
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-amber-500/20 bg-amber-500/10 text-amber-400">
              <FiCreditCard className="h-4 w-4" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-sm font-semibold tracking-wide text-white">
                  BeeCount 账务雷达
                </h3>
                {analytics?.period && (
                  <span className="rounded-full border border-amber-400/20 bg-amber-500/[0.08] px-2 py-0.5 font-mono text-[10px] text-amber-300/90">
                    {analytics.period}
                  </span>
                )}
              </div>
              <p className="text-[10px] font-mono uppercase tracking-[0.18em] text-zinc-500">
                Monthly Cashflow &amp; Asset Allocation
              </p>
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
          <p className="rounded-xl border border-amber-500/20 bg-amber-500/[0.06] px-3 py-2 text-[11px] text-amber-300/90">
            {error}
          </p>
        )}

        {loading && !data ? (
          <div className="space-y-3 py-2">
            <div className="grid grid-cols-3 gap-2.5">
              {[0, 1, 2].map(i => (
                <div
                  key={i}
                  className="h-20 animate-pulse rounded-2xl border border-white/[0.04] bg-white/[0.02]"
                />
              ))}
            </div>
            <div className="h-28 animate-pulse rounded-2xl border border-white/[0.04] bg-white/[0.02]" />
          </div>
        ) : (
          <>
            {/* 本月收支结余三联卡 */}
            {analytics && (
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                <div className="rounded-2xl border border-white/[0.06] bg-zinc-950/60 px-4 py-3">
                  <p className="text-[10px] font-mono uppercase tracking-[0.16em] text-zinc-500">
                    本月支出
                  </p>
                  <p className="mt-1.5 font-mono text-base font-semibold tabular-nums text-amber-300">
                    {formatMoney(analytics.expenseTotal, currency)}
                  </p>
                  <p className="mt-1 text-[10px] text-zinc-600 tabular-nums">
                    {analytics.transactionCount} 笔 · {analytics.distinctDays} 天
                  </p>
                </div>

                <div className="rounded-2xl border border-white/[0.06] bg-zinc-950/60 px-4 py-3">
                  <p className="text-[10px] font-mono uppercase tracking-[0.16em] text-zinc-500">
                    本月收入
                  </p>
                  <p className="mt-1.5 font-mono text-base font-semibold tabular-nums text-emerald-300">
                    {formatMoney(analytics.incomeTotal, currency)}
                  </p>
                  <p className="mt-1 text-[10px] text-zinc-600">已排除不计收支</p>
                </div>

                <div className="rounded-2xl border border-white/[0.06] bg-zinc-950/60 px-4 py-3">
                  <p className="text-[10px] font-mono uppercase tracking-[0.16em] text-zinc-500">
                    本月结余
                  </p>
                  <p
                    className={`mt-1.5 font-mono text-base font-semibold tabular-nums ${
                      analytics.netBalance >= 0 ? 'text-zinc-100' : 'text-rose-300'
                    }`}
                  >
                    {formatMoney(analytics.netBalance, currency, true)}
                  </p>
                  <p className="mt-1 text-[10px] text-zinc-600">净现金流</p>
                </div>
              </div>
            )}

            {/* 账本 / 账户 / 净资产总览条 */}
            {summary && (
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-white/[0.05] bg-zinc-950/45 px-4 py-2.5 text-xs">
                <div className="flex flex-wrap items-center gap-4 text-zinc-400">
                  <span>
                    账本{' '}
                    <strong className="font-mono tabular-nums text-zinc-200">
                      {summary.ledgerCount}
                    </strong>
                  </span>
                  {summary.accountCount !== null && (
                    <span>
                      账户{' '}
                      <strong className="font-mono tabular-nums text-zinc-200">
                        {summary.accountCount}
                      </strong>
                    </span>
                  )}
                  <span>
                    累计{' '}
                    <strong className="font-mono tabular-nums text-zinc-200">
                      {summary.totalTransactions.toLocaleString('zh-CN')}
                    </strong>{' '}
                    笔
                  </span>
                </div>

                <div className="flex items-center gap-2">
                  <span className="text-[10px] font-mono uppercase tracking-[0.14em] text-zinc-500">
                    净资产
                  </span>
                  <span className="font-mono text-xs font-semibold tabular-nums text-white">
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

            {/* 下半区：支出 Top 分类 + 资产配置偏离度 */}
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              {/* Top 消费分类 */}
              <div className="rounded-2xl border border-white/[0.05] bg-zinc-950/45 p-4">
                <p className="mb-3 text-[10px] font-mono uppercase tracking-[0.18em] text-zinc-500">
                  本月支出 Top 分类
                </p>
                {analytics && analytics.topCategories.length > 0 ? (
                  <ul className="space-y-2.5">
                    {analytics.topCategories.slice(0, 5).map(cat => (
                      <li key={cat.id ?? cat.name} className="space-y-1">
                        <div className="flex items-center justify-between gap-2 text-xs">
                          <span className="truncate text-zinc-300">{cat.name}</span>
                          <span className="shrink-0 font-mono text-[11px] tabular-nums text-zinc-400">
                            {formatMoney(cat.total, currency)}
                            <span className="ml-1.5 text-zinc-600">{cat.pct.toFixed(0)}%</span>
                          </span>
                        </div>
                        <div className="h-1 w-full overflow-hidden rounded-full bg-white/[0.05]">
                          <div
                            className="h-full rounded-full bg-amber-400/70"
                            style={{ width: `${Math.min(100, Math.max(4, cat.pct))}%` }}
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

              {/* 资产配置与再平衡提示 */}
              <div className="rounded-2xl border border-white/[0.05] bg-zinc-950/45 p-4">
                <div className="mb-3 flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-[10px] font-mono uppercase tracking-[0.18em] text-zinc-500">
                    <FiPieChart className="h-3 w-3" />
                    资产配置
                  </span>
                  {allocation?.configured && (
                    <span
                      className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 font-mono text-[9px] tracking-wider ${
                        allocation.needsRebalance
                          ? 'border-amber-500/30 bg-amber-500/15 text-amber-300'
                          : 'border-emerald-500/25 bg-emerald-500/10 text-emerald-300'
                      }`}
                    >
                      {allocation.needsRebalance && <FiAlertTriangle className="h-2.5 w-2.5" />}
                      {allocation.needsRebalance && allocation.maxDriftPct !== null
                        ? `偏离 ${allocation.maxDriftPct.toFixed(1)}%`
                        : '配置均衡'}
                    </span>
                  )}
                </div>

                {allocation?.configured && allocation.slices.length > 0 ? (
                  <div className="space-y-2">
                    {allocation.slices.slice(0, 5).map(slice => (
                      <div
                        key={slice.id}
                        className="flex items-center justify-between gap-2 text-xs"
                      >
                        <div className="flex min-w-0 items-center gap-2">
                          <span
                            className="h-2 w-2 shrink-0 rounded-full"
                            style={{ backgroundColor: slice.color }}
                          />
                          <span className="truncate text-zinc-300">{slice.name}</span>
                        </div>
                        <div className="flex shrink-0 items-center gap-2 font-mono text-[11px] tabular-nums">
                          <span className="text-zinc-200">{slice.actualPct.toFixed(1)}%</span>
                          {slice.diffPct !== null && (
                            <span
                              className={
                                Math.abs(slice.diffPct) >= 5
                                  ? 'text-amber-300'
                                  : 'text-zinc-500'
                              }
                            >
                              {slice.diffPct > 0 ? '+' : ''}
                              {slice.diffPct.toFixed(1)}%
                            </span>
                          )}
                        </div>
                      </div>
                    ))}
                    {allocation.warningCount > 0 && (
                      <p className="pt-1 text-[10px] text-amber-300/80">
                        {allocation.warningCount} 项持仓超额告警待核对
                      </p>
                    )}
                  </div>
                ) : (
                  <p className="py-4 text-center text-xs font-light text-zinc-600">
                    尚未配置资产目标占比
                  </p>
                )}
              </div>
            </div>

            {partialErrorValues.length > 0 && (
              <p className="rounded-xl border border-amber-500/15 bg-amber-500/[0.05] px-3 py-2 text-[11px] text-amber-300/85">
                部分子模块暂不可用：{partialErrorValues.join(' · ')}
              </p>
            )}
          </>
        )}
      </div>
    </SpotlightCard>
  )
}
