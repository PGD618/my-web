import { NextRequest, NextResponse } from 'next/server'
import { getRole } from '@/server/auth'
import { verifySameOrigin } from '@/server/csrf'
import { PayloadTooLargeError, readBoundedText } from '@/server/requestBody'
import type { AdminMemoItem, AdminMemoVisibility } from '@/features/admin/types'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

const MEMOS_TIMEOUT_MS = 5000
const MAX_MEMO_CONTENT_LENGTH = 5000
const MAX_BODY_BYTES = 32 * 1024
const VALID_VISIBILITIES = new Set<AdminMemoVisibility>(['PRIVATE', 'PUBLIC', 'PROTECTED'])
const TAG_RE = /(?:^|[\s\u3000])#([^\s#.,!?;:，。！？；：()（）[\]【】]{1,32})/g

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

function getMemosConfig(): { baseUrl: string; token: string } | null {
  const baseUrl = sanitizeHttpUrl(process.env.PRIVATE_MEMOS_URL)
  const token = process.env.PRIVATE_MEMOS_TOKEN?.trim()
  if (!baseUrl || !token) return null
  return { baseUrl, token }
}

function extractInlineTags(content: string): string[] {
  const tags: string[] = []
  const seen = new Set<string>()
  for (const match of content.matchAll(TAG_RE)) {
    const tag = match[1]?.trim()
    if (tag && !seen.has(tag)) {
      seen.add(tag)
      tags.push(tag)
    }
  }
  return tags
}

function normalizeVisibility(raw: unknown): AdminMemoVisibility {
  if (typeof raw === 'string') {
    const upper = raw.trim().toUpperCase() as AdminMemoVisibility
    if (VALID_VISIBILITIES.has(upper)) return upper
  }
  return 'PRIVATE'
}

function normalizeMemoItem(raw: unknown, fallbackIndex = 0): AdminMemoItem | null {
  if (!raw || typeof raw !== 'object') return null
  const obj = raw as Record<string, unknown>
  const content = typeof obj.content === 'string' ? obj.content : ''
  const name =
    typeof obj.name === 'string' && obj.name.trim()
      ? obj.name.trim()
      : typeof obj.uid === 'string' && obj.uid.trim()
        ? obj.uid.trim()
        : typeof obj.id === 'string' || typeof obj.id === 'number'
          ? String(obj.id)
          : `memo-${fallbackIndex}`

  const createTime =
    typeof obj.createTime === 'string' && obj.createTime.trim()
      ? obj.createTime.trim()
      : typeof obj.displayTime === 'string' && obj.displayTime.trim()
        ? obj.displayTime.trim()
        : null

  const updateTime =
    typeof obj.updateTime === 'string' && obj.updateTime.trim()
      ? obj.updateTime.trim()
      : null

  const rawTags = Array.isArray(obj.tags)
    ? obj.tags
        .filter((t): t is string => typeof t === 'string')
        .map(t => t.trim().replace(/^#/, ''))
        .filter(Boolean)
    : []

  const tags = rawTags.length > 0 ? Array.from(new Set(rawTags)) : extractInlineTags(content)

  return {
    name,
    content,
    visibility: normalizeVisibility(obj.visibility),
    createTime,
    updateTime,
    tags,
  }
}

export async function GET(req: NextRequest) {
  const role = await getRole(req)
  if (role !== 'owner') {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401, headers: NO_STORE_HEADERS })
  }

  const config = getMemosConfig()
  if (!config) {
    return NextResponse.json(
      { configured: false, items: [] },
      { status: 200, headers: NO_STORE_HEADERS }
    )
  }

  try {
    const res = await fetch(`${config.baseUrl}/api/memos?pageSize=8`, {
      method: 'GET',
      headers: {
        Accept: 'application/json',
        Authorization: `Bearer ${config.token}`,
      },
      cache: 'no-store',
      redirect: 'manual',
      signal: AbortSignal.timeout(MEMOS_TIMEOUT_MS),
    })

    if (!res.ok) {
      return NextResponse.json(
        { configured: true, items: [], error: 'Memos 服务返回异常状态，请稍后重试' },
        { status: 502, headers: NO_STORE_HEADERS }
      )
    }

    const payload = (await res.json()) as unknown
    const rawList: unknown[] = Array.isArray(payload)
      ? payload
      : payload && typeof payload === 'object'
        ? Array.isArray((payload as { memos?: unknown }).memos)
          ? ((payload as { memos: unknown[] }).memos)
          : Array.isArray((payload as { items?: unknown }).items)
            ? ((payload as { items: unknown[] }).items)
            : []
        : []

    const items = rawList
      .slice(0, 8)
      .map((item, i) => normalizeMemoItem(item, i))
      .filter((item): item is AdminMemoItem => item !== null)

    return NextResponse.json(
      { configured: true, items },
      { status: 200, headers: NO_STORE_HEADERS }
    )
  } catch (error) {
    const timedOut = error instanceof Error && error.name === 'TimeoutError'
    return NextResponse.json(
      {
        configured: true,
        items: [],
        error: timedOut ? '连接 Memos 超时，请稍后重试' : '无法连接到 Memos 服务',
      },
      { status: timedOut ? 504 : 502, headers: NO_STORE_HEADERS }
    )
  }
}

export async function POST(req: NextRequest) {
  const role = await getRole(req)
  if (role !== 'owner') {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401, headers: NO_STORE_HEADERS })
  }

  if (!verifySameOrigin(req, { requireExplicitOrigin: true })) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403, headers: NO_STORE_HEADERS })
  }

  const config = getMemosConfig()
  if (!config) {
    return NextResponse.json(
      { error: 'Memos 未配置服务地址或访问令牌' },
      { status: 503, headers: NO_STORE_HEADERS }
    )
  }

  let rawBody: string
  try {
    rawBody = await readBoundedText(req, MAX_BODY_BYTES)
  } catch (error) {
    if (error instanceof PayloadTooLargeError) {
      return NextResponse.json(
        { error: 'Payload too large' },
        { status: 413, headers: NO_STORE_HEADERS }
      )
    }
    return NextResponse.json(
      { error: 'Invalid request body' },
      { status: 400, headers: NO_STORE_HEADERS }
    )
  }

  let parsed: unknown
  try {
    parsed = JSON.parse(rawBody)
  } catch {
    return NextResponse.json(
      { error: 'Invalid JSON payload' },
      { status: 400, headers: NO_STORE_HEADERS }
    )
  }

  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    return NextResponse.json(
      { error: 'Invalid request payload' },
      { status: 400, headers: NO_STORE_HEADERS }
    )
  }

  const bodyObj = parsed as { content?: unknown; visibility?: unknown }
  if (typeof bodyObj.content !== 'string') {
    return NextResponse.json(
      { error: '随记内容不能为空' },
      { status: 400, headers: NO_STORE_HEADERS }
    )
  }

  const trimmed = bodyObj.content.trim()
  if (trimmed.length < 1 || trimmed.length > MAX_MEMO_CONTENT_LENGTH) {
    return NextResponse.json(
      { error: `随记长度需在 1 至 ${MAX_MEMO_CONTENT_LENGTH} 字之间` },
      { status: 400, headers: NO_STORE_HEADERS }
    )
  }

  let visibility: AdminMemoVisibility = 'PRIVATE'
  if (bodyObj.visibility !== undefined && bodyObj.visibility !== null) {
    if (
      typeof bodyObj.visibility !== 'string' ||
      !VALID_VISIBILITIES.has(bodyObj.visibility as AdminMemoVisibility)
    ) {
      return NextResponse.json(
        { error: 'visibility 仅支持 PRIVATE / PUBLIC / PROTECTED' },
        { status: 400, headers: NO_STORE_HEADERS }
      )
    }
    visibility = bodyObj.visibility as AdminMemoVisibility
  }

  try {
    const res = await fetch(`${config.baseUrl}/api/memos`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
        Authorization: `Bearer ${config.token}`,
      },
      body: JSON.stringify({ content: trimmed, visibility }),
      cache: 'no-store',
      redirect: 'manual',
      signal: AbortSignal.timeout(MEMOS_TIMEOUT_MS),
    })

    if (!res.ok) {
      return NextResponse.json(
        { error: '写入 Memos 失败，请检查令牌权限或服务状态' },
        { status: 502, headers: NO_STORE_HEADERS }
      )
    }

    const createdPayload = (await res.json()) as unknown
    const rawCreated =
      createdPayload &&
      typeof createdPayload === 'object' &&
      'memo' in createdPayload &&
      (createdPayload as { memo?: unknown }).memo
        ? (createdPayload as { memo: unknown }).memo
        : createdPayload

    const item = normalizeMemoItem(rawCreated) ?? {
      name: `memo-${Date.now()}`,
      content: trimmed,
      visibility,
      createTime: new Date().toISOString(),
      updateTime: null,
      tags: extractInlineTags(trimmed),
    }

    return NextResponse.json({ item }, { status: 201, headers: NO_STORE_HEADERS })
  } catch (error) {
    const timedOut = error instanceof Error && error.name === 'TimeoutError'
    return NextResponse.json(
      { error: timedOut ? '写入 Memos 超时，请稍后重试' : '无法连接到 Memos 服务' },
      { status: timedOut ? 504 : 502, headers: NO_STORE_HEADERS }
    )
  }
}
