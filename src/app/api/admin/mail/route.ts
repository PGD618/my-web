import { NextRequest, NextResponse } from 'next/server'
import { getRole } from '@/server/auth'
import { buildSameOriginUrl } from '@/server/privateApps'
import type {
  MailHighlightMessage,
  MailProvider,
  MailSummaryData,
} from '@/features/admin/types'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

const MAIL_TIMEOUT_MS = 4000
const MAX_HIGHLIGHTS = 5
const VALID_PROVIDERS = new Set<MailProvider>(['gmail', 'qq', '163', 'custom'])

const NO_STORE_HEADERS = {
  'Cache-Control': 'no-store',
} as const

/**
 * 仅允许合法 http(s) 地址，拒绝内嵌凭据并剥离 query/hash，防止意外透传任何敏感参数。
 */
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

function getMailConfig(): { baseUrl: string; token: string } | null {
  const baseUrl = sanitizeHttpUrl(process.env.PRIVATE_MAIL_URL)
  const token = process.env.PRIVATE_MAIL_SUMMARY_TOKEN?.trim()
  if (!baseUrl || !token) return null
  return { baseUrl, token }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value)
}

function toNonNegativeInt(value: unknown): number {
  const num = typeof value === 'number' ? value : Number(value)
  if (!Number.isFinite(num)) return 0
  return Math.max(0, Math.round(num))
}

function normalizeProvider(raw: unknown): MailProvider {
  if (typeof raw === 'string') {
    const lower = raw.trim().toLowerCase() as MailProvider
    if (VALID_PROVIDERS.has(lower)) return lower
  }
  return 'custom'
}

function normalizeIsoTimestamp(raw: unknown): string | null {
  if (typeof raw !== 'string') return null
  const trimmed = raw.trim()
  return trimmed || null
}

function normalizeHighlight(raw: unknown, index: number): MailHighlightMessage | null {
  if (!isRecord(raw)) return null
  const id =
    typeof raw.id === 'string' && raw.id.trim()
      ? raw.id.trim().slice(0, 128)
      : `mail-${index}`

  const senderRaw =
    typeof raw.sender_name === 'string' ? raw.sender_name.trim() : ''
  const subjectRaw = typeof raw.subject === 'string' ? raw.subject.trim() : ''

  return {
    id,
    provider: normalizeProvider(raw.provider),
    senderName: (senderRaw || '未知发件人').slice(0, 120),
    subject: (subjectRaw || '（无主题）').slice(0, 200),
    receivedAt: normalizeIsoTimestamp(raw.received_at),
    isUnread: Boolean(raw.is_unread),
  }
}

function normalizeMailSummary(payload: unknown): MailSummaryData | null {
  if (!isRecord(payload)) return null
  const accountsObj = isRecord(payload.accounts) ? payload.accounts : null
  const inboxObj = isRecord(payload.inbox) ? payload.inbox : null
  const shieldObj = isRecord(payload.shield) ? payload.shield : null
  if (!accountsObj || !inboxObj || !shieldObj) {
    return null
  }

  const rawProviders = Array.isArray(accountsObj.providers) ? accountsObj.providers : []
  const providers: MailProvider[] = Array.from(
    new Set(
      rawProviders
        .filter((item): item is string => typeof item === 'string')
        .map(item => item.trim().toLowerCase() as MailProvider)
        .filter(item => VALID_PROVIDERS.has(item))
    )
  )

  const rawHighlights = Array.isArray(payload.latest_highlights)
    ? payload.latest_highlights
    : []
  const latestHighlights = rawHighlights
    .slice(0, MAX_HIGHLIGHTS)
    .map((item, idx) => normalizeHighlight(item, idx))
    .filter((item): item is MailHighlightMessage => item !== null)

  return {
    generatedAt: normalizeIsoTimestamp(payload.generated_at),
    accounts: {
      total: toNonNegativeInt(accountsObj.total),
      connected: toNonNegativeInt(accountsObj.connected),
      error: toNonNegativeInt(accountsObj.error),
      providers,
    },
    inbox: {
      unreadTotal: toNonNegativeInt(inboxObj.unread_total),
      unreadImportant: toNonNegativeInt(inboxObj.unread_important),
      todayReceived: toNonNegativeInt(inboxObj.today_received),
    },
    shield: {
      activeRules: toNonNegativeInt(shieldObj.active_rules),
      blockedToday: toNonNegativeInt(shieldObj.blocked_today),
      blocked7d: toNonNegativeInt(shieldObj.blocked_7d),
      unsubscribedTotal: toNonNegativeInt(shieldObj.unsubscribed_total),
      noisySendersCount: toNonNegativeInt(shieldObj.noisy_senders_count),
    },
    latestHighlights,
  }
}

export async function GET(req: NextRequest) {
  const role = await getRole(req)
  if (role !== 'owner') {
    return NextResponse.json(
      { error: 'Unauthorized' },
      { status: 401, headers: NO_STORE_HEADERS }
    )
  }

  const config = getMailConfig()
  if (!config) {
    return NextResponse.json(
      { configured: false },
      { status: 200, headers: NO_STORE_HEADERS }
    )
  }

  const summaryUrl = buildSameOriginUrl(config.baseUrl, '/api/v1/summary')
  if (!summaryUrl) {
    return NextResponse.json(
      { configured: false },
      { status: 200, headers: NO_STORE_HEADERS }
    )
  }

  try {
    const res = await fetch(summaryUrl, {
      method: 'GET',
      headers: {
        Accept: 'application/json',
        'X-Summary-Token': config.token,
      },
      cache: 'no-store',
      redirect: 'manual',
      signal: AbortSignal.timeout(MAIL_TIMEOUT_MS),
    })

    if (!res.ok) {
      const errorMessage =
        res.status === 401 || res.status === 403
          ? '邮件服务摘要令牌校验失败，请检查服务端配置'
          : '邮件服务返回异常状态，请稍后重试'
      return NextResponse.json(
        {
          configured: true,
          mailAppUrl: config.baseUrl,
          summary: null,
          error: errorMessage,
        },
        { status: 502, headers: NO_STORE_HEADERS }
      )
    }

    let payload: unknown
    try {
      payload = await res.json()
    } catch {
      return NextResponse.json(
        {
          configured: true,
          mailAppUrl: config.baseUrl,
          summary: null,
          error: '邮件服务返回数据格式异常',
        },
        { status: 502, headers: NO_STORE_HEADERS }
      )
    }

    const summary = normalizeMailSummary(payload)
    if (!summary) {
      return NextResponse.json(
        {
          configured: true,
          mailAppUrl: config.baseUrl,
          summary: null,
          error: '邮件服务返回数据结构不完整',
        },
        { status: 502, headers: NO_STORE_HEADERS }
      )
    }

    return NextResponse.json(
      {
        configured: true,
        mailAppUrl: config.baseUrl,
        summary,
      },
      { status: 200, headers: NO_STORE_HEADERS }
    )
  } catch (error) {
    const timedOut = error instanceof Error && error.name === 'TimeoutError'
    return NextResponse.json(
      {
        configured: true,
        mailAppUrl: config.baseUrl,
        summary: null,
        error: timedOut ? '连接邮件服务超时，请稍后重试' : '无法连接到邮件服务',
      },
      { status: timedOut ? 504 : 502, headers: NO_STORE_HEADERS }
    )
  }
}
