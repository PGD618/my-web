import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { NextRequest } from 'next/server'
import { GET } from './route'
import { ADMIN_SESSION_COOKIE, signSessionToken } from '@/server/auth'

const TEST_SECRET = 'test-secret-key-at-least-32-characters-long!'
const BEECOUNT_URL = 'https://beecount.private.example'
const BEECOUNT_TOKEN = 'bc-read-pat-secret-999'

function makeGetReq(cookie?: string) {
  const headers: Record<string, string> = {}
  if (cookie) {
    headers.cookie = `${ADMIN_SESSION_COOKIE}=${cookie}`
  }
  return new NextRequest('https://www.pgdream.cn/api/admin/beecount', {
    method: 'GET',
    headers,
  })
}

describe('GET /api/admin/beecount', () => {
  let ownerCookie: string

  beforeEach(async () => {
    vi.stubEnv('JWT_SECRET', TEST_SECRET)
    ownerCookie = await signSessionToken()
  })

  afterEach(() => {
    vi.unstubAllEnvs()
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
  })

  it('未登录访客返回 401', async () => {
    const res = await GET(makeGetReq())
    expect(res.status).toBe(401)
  })

  it('未配置 URL 或 Token 时优雅返回 configured: false', async () => {
    vi.stubEnv('PRIVATE_BEECOUNT_URL', BEECOUNT_URL)
    vi.stubEnv('PRIVATE_BEECOUNT_TOKEN', '')

    const res = await GET(makeGetReq(ownerCookie))
    expect(res.status).toBe(200)
    expect(await res.json()).toEqual({ configured: false })
  })

  it('并行拉取全部只读端点并归一化输出（含精确 scope=month 查询参数）', async () => {
    vi.stubEnv('PRIVATE_BEECOUNT_URL', `${BEECOUNT_URL}/`)
    vi.stubEnv('PRIVATE_BEECOUNT_TOKEN', BEECOUNT_TOKEN)

    const fetchMock = vi.fn(async (input: string | URL, init?: RequestInit) => {
      const url = String(input)
      expect(init?.redirect).toBe('manual')
      expect((init?.headers as Record<string, string>).Authorization).toBe(
        `Bearer ${BEECOUNT_TOKEN}`
      )

      if (url.endsWith('/api/v1/read/ledgers')) {
        return new Response(
          JSON.stringify([
            {
              ledger_id: 'default',
              ledger_name: '日常账本',
              currency: 'CNY',
              transaction_count: 128,
              income_total: 30000,
              expense_total: 12000,
              balance: 18000,
            },
          ]),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        )
      }

      if (url.endsWith('/api/v1/read/workspace/accounts')) {
        return new Response(
          JSON.stringify([
            {
              id: 'acc-1',
              name: '招商储蓄卡',
              account_type: 'debit_card',
              currency: 'CNY',
              balance: 50000,
              hidden: false,
            },
            {
              id: 'acc-2',
              name: '招行信用卡',
              account_type: 'credit_card',
              currency: 'CNY',
              balance: -2400,
              hidden: false,
            },
          ]),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        )
      }

      if (url.includes('/api/v1/read/workspace/analytics')) {
        expect(url).toContain('scope=month')
        expect(url).toContain('metric=expense')
        return new Response(
          JSON.stringify({
            summary: {
              transaction_count: 24,
              income_total: 12000,
              expense_total: 3600,
              balance: 8400,
              distinct_days: 15,
            },
            category_ranks: [
              { category_id: 'c1', category_name: '餐饮', total: 1800, tx_count: 12 },
              { category_id: 'c2', category_name: '交通', total: 900, tx_count: 6 },
            ],
            range: { scope: 'month', metric: 'expense', period: '2026-12' },
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        )
      }

      if (url.endsWith('/api/v1/read/workspace/asset-allocation')) {
        return new Response(
          JSON.stringify({
            configured: true,
            base_currency: 'CNY',
            multi_currency: false,
            total: 47600,
            missing_currencies: [],
            warnings: [],
            slices: [
              {
                id: 's1',
                name: '现金',
                color: '#10b981',
                is_unassigned: false,
                value: 30000,
                actual_pct: 63.0,
                target_pct: 55.0,
                diff_pct: 8.0,
                rebalance_delta: -3808,
              },
            ],
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        )
      }

      return new Response('Not found', { status: 404 })
    })
    vi.stubGlobal('fetch', fetchMock)

    const res = await GET(makeGetReq(ownerCookie))
    expect(res.status).toBe(200)
    const body = await res.json()

    expect(body.configured).toBe(true)
    expect(body.partialErrors).toEqual({})
    expect(body.summary).toMatchObject({
      ledgerCount: 1,
      accountCount: 2,
      currency: 'CNY',
      totalTransactions: 128,
      totalAssets: 50000,
      totalLiabilities: -2400,
      netWorth: 47600,
    })
    expect(body.analytics).toMatchObject({
      period: '2026-12',
      incomeTotal: 12000,
      expenseTotal: 3600,
      netBalance: 8400,
      topCategories: [
        { id: 'c1', name: '餐饮', total: 1800, txCount: 12, pct: 50 },
        { id: 'c2', name: '交通', total: 900, txCount: 6, pct: 25 },
      ],
    })
    expect(body.assetAllocation).toMatchObject({
      configured: true,
      baseCurrency: 'CNY',
      total: 47600,
      maxDriftPct: 8,
      needsRebalance: true,
    })
    expect(JSON.stringify(body)).not.toContain(BEECOUNT_TOKEN)
  })

  it('部分上游接口失败时仍返回其余模块数据并记录 partialErrors', async () => {
    vi.stubEnv('PRIVATE_BEECOUNT_URL', BEECOUNT_URL)
    vi.stubEnv('PRIVATE_BEECOUNT_TOKEN', BEECOUNT_TOKEN)

    const fetchMock = vi.fn(async (input: string | URL) => {
      const url = String(input)
      if (url.includes('/workspace/analytics')) {
        return new Response('Internal Server Error', { status: 500 })
      }
      if (url.endsWith('/api/v1/read/workspace/accounts')) {
        throw new Error('ECONNREFUSED')
      }
      if (url.endsWith('/api/v1/read/ledgers')) {
        return new Response(
          JSON.stringify([
            {
              ledger_id: 'default',
              ledger_name: '主账本',
              currency: 'CNY',
              transaction_count: 50,
              income_total: 10000,
              expense_total: 4000,
              balance: 6000,
            },
          ]),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        )
      }
      return new Response(
        JSON.stringify({
          configured: true,
          base_currency: 'CNY',
          multi_currency: false,
          total: 20000,
          missing_currencies: [],
          warnings: [],
          slices: [],
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      )
    })
    vi.stubGlobal('fetch', fetchMock)

    const res = await GET(makeGetReq(ownerCookie))
    expect(res.status).toBe(200)
    const body = await res.json()

    expect(body.configured).toBe(true)
    expect(body.summary).not.toBeNull()
    expect(body.summary.ledgerCount).toBe(1)
    expect(body.summary.accountCount).toBeNull()
    expect(body.analytics).toBeNull()
    expect(body.assetAllocation).toMatchObject({ configured: true, total: 20000 })
    expect(body.partialErrors.analytics).toBeTruthy()
    expect(body.partialErrors.accounts).toBeTruthy()
    expect(body.partialErrors.ledgers).toBeUndefined()
    expect(JSON.stringify(body)).not.toContain(BEECOUNT_TOKEN)
  })

  it('M-03: 上游返回 3xx 重定向时不跟随跳转并记录 partialErrors', async () => {
    vi.stubEnv('PRIVATE_BEECOUNT_URL', BEECOUNT_URL)
    vi.stubEnv('PRIVATE_BEECOUNT_TOKEN', BEECOUNT_TOKEN)

    const fetchMock = vi.fn(async (_input: string | URL, init?: RequestInit) => {
      expect(init?.redirect).toBe('manual')
      return new Response(null, {
        status: 302,
        headers: { Location: 'https://evil.example/steal' },
      })
    })
    vi.stubGlobal('fetch', fetchMock)

    const res = await GET(makeGetReq(ownerCookie))
    expect(res.status).toBe(200)
    const body = await res.json()
    expect(body.partialErrors.ledgers).toContain('重定向')
    expect(JSON.stringify(body)).not.toContain(BEECOUNT_TOKEN)
  })
})
