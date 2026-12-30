import { NextRequest, NextResponse } from 'next/server'
import { getRole } from '@/server/auth'
import type {
  BeeCountAllocationSlice,
  BeeCountAnalytics,
  BeeCountAssetAllocation,
  BeeCountCategoryRank,
  BeeCountLedgerSummary,
  BeeCountSummary,
} from '@/features/admin/types'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

const BEECOUNT_TIMEOUT_MS = 6000
const CHINA_TZ_OFFSET_MINUTES = 480
const REBALANCE_DRIFT_THRESHOLD_PCT = 5

const NO_STORE_HEADERS = {
  'Cache-Control': 'no-store',
} as const

function sanitizeHttpUrl(raw: string | undefined): string | null {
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

function getBeeCountConfig(): { baseUrl: string; token: string } | null {
  const baseUrl = sanitizeHttpUrl(process.env.PRIVATE_BEECOUNT_URL)
  const token = process.env.PRIVATE_BEECOUNT_TOKEN?.trim()
  if (!baseUrl || !token) return null
  return { baseUrl, token }
}

function toNumber(value: unknown, fallback = 0): number {
  const num = typeof value === 'number' ? value : Number(value)
  return Number.isFinite(num) ? num : fallback
}

function toOptionalNumber(value: unknown): number | null {
  if (value === null || value === undefined) return null
  const num = typeof value === 'number' ? value : Number(value)
  return Number.isFinite(num) ? num : null
}

function toStringOrEmpty(value: unknown): string {
  return typeof value === 'string' ? value.trim() : ''
}

function roundMoney(value: number): number {
  const rounded = Math.round(value * 100) / 100
  return Object.is(rounded, -0) ? 0 : rounded
}

type UpstreamFetchResult =
  | { ok: true; data: unknown }
  | { ok: false; message: string }

async function fetchBeeCountJson(
  url: string,
  token: string,
  signal: AbortSignal,
  label: string
): Promise<UpstreamFetchResult> {
  try {
    const res = await fetch(url, {
      method: 'GET',
      headers: {
        Accept: 'application/json',
        Authorization: `Bearer ${token}`,
      },
      cache: 'no-store',
      redirect: 'manual',
      signal,
    })

    if (res.status >= 300 && res.status < 400) {
      return { ok: false, message: `${label}返回异常重定向（${res.status}）` }
    }

    if (!res.ok) {
      return { ok: false, message: `${label}返回异常状态（${res.status}）` }
    }

    const data = (await res.json()) as unknown
    return { ok: true, data }
  } catch (error) {
    const timedOut = error instanceof Error && error.name === 'TimeoutError'
    return {
      ok: false,
      message: timedOut ? `${label}请求超时` : `${label}暂时不可用`,
    }
  }
}

function normalizeSummary(
  ledgersRaw: unknown,
  accountsRaw: unknown
): BeeCountSummary | null {
  const ledgersArr = Array.isArray(ledgersRaw) ? ledgersRaw : null
  const accountsArr = Array.isArray(accountsRaw) ? accountsRaw : null
  if (!ledgersArr && !accountsArr) return null

  const ledgers: BeeCountLedgerSummary[] = (ledgersArr ?? [])
    .filter((item): item is Record<string, unknown> => Boolean(item) && typeof item === 'object')
    .map(item => ({
      id: toStringOrEmpty(item.ledger_id) || toStringOrEmpty(item.id),
      name: toStringOrEmpty(item.ledger_name) || toStringOrEmpty(item.name) || '默认账本',
      currency: (toStringOrEmpty(item.currency) || 'CNY').toUpperCase(),
      transactionCount: Math.max(0, Math.round(toNumber(item.transaction_count))),
      incomeTotal: roundMoney(toNumber(item.income_total)),
      expenseTotal: roundMoney(toNumber(item.expense_total)),
      balance: roundMoney(toNumber(item.balance)),
    }))

  const totalTransactions = ledgers.reduce((acc, item) => acc + item.transactionCount, 0)

  let accountCount: number | null = null
  let totalAssets: number | null = null
  let totalLiabilities: number | null = null
  let netWorth: number | null = null
  const currencies = new Set<string>(ledgers.map(l => l.currency).filter(Boolean))

  if (accountsArr) {
    const visibleAccounts = accountsArr.filter(
      (item): item is Record<string, unknown> =>
        Boolean(item) && typeof item === 'object' && item.hidden !== true
    )
    accountCount = visibleAccounts.length

    const accountCurrencies = new Set<string>()
    for (const acc of visibleAccounts) {
      const code = (toStringOrEmpty(acc.currency) || 'CNY').toUpperCase()
      accountCurrencies.add(code)
      currencies.add(code)
    }

    if (accountCurrencies.size <= 1) {
      let assets = 0
      let liabilities = 0
      for (const acc of visibleAccounts) {
        const balance = toNumber(acc.balance)
        const accountType = toStringOrEmpty(acc.account_type)
        const isCredit = accountType === 'credit_card'
        const isLiability = accountType === 'credit_card' || accountType === 'loan'

        if (isLiability && !(isCredit && balance > 0)) {
          liabilities += balance
        } else {
          assets += balance
        }
      }
      totalAssets = roundMoney(assets)
      totalLiabilities = roundMoney(liabilities)
      netWorth = roundMoney(assets + liabilities)
    }
  }

  const currency = ledgers[0]?.currency ?? Array.from(currencies)[0] ?? 'CNY'

  return {
    ledgerCount: ledgers.length,
    accountCount,
    currency,
    multiCurrency: currencies.size > 1,
    totalTransactions,
    totalAssets,
    totalLiabilities,
    netWorth,
    ledgers: ledgers.slice(0, 6),
  }
}

function normalizeAnalytics(raw: unknown): BeeCountAnalytics | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null
  const obj = raw as Record<string, unknown>
  const summaryObj =
    obj.summary && typeof obj.summary === 'object'
      ? (obj.summary as Record<string, unknown>)
      : null
  if (!summaryObj) return null

  const rangeObj =
    obj.range && typeof obj.range === 'object'
      ? (obj.range as Record<string, unknown>)
      : null

  const expenseTotal = roundMoney(toNumber(summaryObj.expense_total))
  const incomeTotal = roundMoney(toNumber(summaryObj.income_total))
  const netBalance = roundMoney(
    summaryObj.balance !== undefined
      ? toNumber(summaryObj.balance)
      : incomeTotal - expenseTotal
  )

  const rawRanks = Array.isArray(obj.category_ranks) ? obj.category_ranks : []
  const topCategories: BeeCountCategoryRank[] = rawRanks
    .filter((item): item is Record<string, unknown> => Boolean(item) && typeof item === 'object')
    .slice(0, 6)
    .map(item => {
      const total = roundMoney(toNumber(item.total))
      const pct = expenseTotal > 0 ? Math.round((total / expenseTotal) * 1000) / 10 : 0
      return {
        id: toStringOrEmpty(item.category_id) || null,
        name: toStringOrEmpty(item.category_name) || '未分类',
        total,
        txCount: Math.max(0, Math.round(toNumber(item.tx_count))),
        pct,
      }
    })

  return {
    period: toStringOrEmpty(rangeObj?.period) || null,
    transactionCount: Math.max(0, Math.round(toNumber(summaryObj.transaction_count))),
    incomeTotal,
    expenseTotal,
    netBalance,
    distinctDays: Math.max(0, Math.round(toNumber(summaryObj.distinct_days))),
    topCategories,
  }
}

function normalizeAssetAllocation(raw: unknown): BeeCountAssetAllocation | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null
  const obj = raw as Record<string, unknown>
  if (typeof obj.configured !== 'boolean') return null

  const rawSlices = Array.isArray(obj.slices) ? obj.slices : []
  const slices: BeeCountAllocationSlice[] = rawSlices
    .filter((item): item is Record<string, unknown> => Boolean(item) && typeof item === 'object')
    .map(item => ({
      id: toStringOrEmpty(item.id) || toStringOrEmpty(item.name),
      name: toStringOrEmpty(item.name) || '未分配',
      color: toStringOrEmpty(item.color) || '#71717a',
      isUnassigned: Boolean(item.is_unassigned),
      value: roundMoney(toNumber(item.value)),
      actualPct: Math.round(toNumber(item.actual_pct) * 10) / 10,
      targetPct: toOptionalNumber(item.target_pct),
      diffPct: toOptionalNumber(item.diff_pct),
      rebalanceDelta: toOptionalNumber(item.rebalance_delta),
    }))

  let maxDriftPct: number | null = null
  for (const slice of slices) {
    if (slice.diffPct !== null) {
      const absDrift = Math.abs(slice.diffPct)
      if (maxDriftPct === null || absDrift > maxDriftPct) {
        maxDriftPct = Math.round(absDrift * 10) / 10
      }
    }
  }

  const warnings = Array.isArray(obj.warnings) ? obj.warnings : []

  return {
    configured: obj.configured,
    baseCurrency: (toStringOrEmpty(obj.base_currency) || 'CNY').toUpperCase(),
    multiCurrency: Boolean(obj.multi_currency),
    total: roundMoney(toNumber(obj.total)),
    maxDriftPct,
    needsRebalance:
      maxDriftPct !== null && maxDriftPct >= REBALANCE_DRIFT_THRESHOLD_PCT,
    warningCount: warnings.length,
    slices: slices.slice(0, 8),
  }
}

export async function GET(req: NextRequest) {
  const role = await getRole(req)
  if (role !== 'owner') {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401, headers: NO_STORE_HEADERS })
  }

  const config = getBeeCountConfig()
  if (!config) {
    return NextResponse.json(
      { configured: false },
      { status: 200, headers: NO_STORE_HEADERS }
    )
  }

  const signal = AbortSignal.timeout(BEECOUNT_TIMEOUT_MS)
  const { baseUrl, token } = config

  // 共享 6s 超时预算并行拉取 BeeCount-Cloud 只读聚合接口，单路失败不影响其余模块渲染。
  // 注：BeeCount-Cloud 的 /workspace/analytics 使用 scope=month&metric=expense（省略 period 自动取当前月）。
  const [ledgersRes, accountsRes, analyticsRes, allocationRes] = await Promise.all([
    fetchBeeCountJson(`${baseUrl}/api/v1/read/ledgers`, token, signal, '账本总览'),
    fetchBeeCountJson(`${baseUrl}/api/v1/read/workspace/accounts`, token, signal, '账户列表'),
    fetchBeeCountJson(
      `${baseUrl}/api/v1/read/workspace/analytics?scope=month&metric=expense&tz_offset_minutes=${CHINA_TZ_OFFSET_MINUTES}`,
      token,
      signal,
      '月度收支统计'
    ),
    fetchBeeCountJson(
      `${baseUrl}/api/v1/read/workspace/asset-allocation`,
      token,
      signal,
      '资产配置'
    ),
  ])

  const partialErrors: Record<string, string> = {}
  if (!ledgersRes.ok) partialErrors.ledgers = ledgersRes.message
  if (!accountsRes.ok) partialErrors.accounts = accountsRes.message
  if (!analyticsRes.ok) partialErrors.analytics = analyticsRes.message
  if (!allocationRes.ok) partialErrors.assetAllocation = allocationRes.message

  const summary = normalizeSummary(
    ledgersRes.ok ? ledgersRes.data : null,
    accountsRes.ok ? accountsRes.data : null
  )
  const analytics = analyticsRes.ok ? normalizeAnalytics(analyticsRes.data) : null
  const assetAllocation = allocationRes.ok
    ? normalizeAssetAllocation(allocationRes.data)
    : null

  return NextResponse.json(
    {
      configured: true,
      fetchedAt: new Date().toISOString(),
      summary,
      analytics,
      assetAllocation,
      partialErrors,
    },
    { status: 200, headers: NO_STORE_HEADERS }
  )
}
