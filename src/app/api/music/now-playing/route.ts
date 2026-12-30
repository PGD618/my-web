import { createHash, timingSafeEqual } from 'node:crypto'
import { NextRequest, NextResponse } from 'next/server'
import {
  getNowPlaying,
  saveNowPlaying,
  validateNowPlayingPayload,
} from '@/server/nowPlayingStore'
import { PayloadTooLargeError, readBoundedText } from '@/server/requestBody'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

const MAX_BODY_BYTES = 8 * 1024
const NO_STORE_HEADERS = {
  'Cache-Control': 'no-store',
  'X-Robots-Tag': 'noindex, nofollow',
  'Cross-Origin-Resource-Policy': 'same-origin',
} as const

function constantTimeTokenMatch(expected: string, provided: string): boolean {
  const expectedDigest = createHash('sha256').update(expected, 'utf8').digest()
  const providedDigest = createHash('sha256').update(provided, 'utf8').digest()
  return timingSafeEqual(expectedDigest, providedDigest)
}

function extractBearerToken(headerValue: string | null): string | null {
  if (!headerValue) return null
  const match = /^Bearer\s+(\S+)$/i.exec(headerValue.trim())
  return match ? match[1] : null
}

export async function GET() {
  return NextResponse.json(getNowPlaying(), {
    status: 200,
    headers: NO_STORE_HEADERS,
  })
}

export async function POST(req: NextRequest) {
  const expectedToken = process.env.MUSIC_SYNC_TOKEN?.trim()
  if (!expectedToken) {
    return NextResponse.json(
      { error: 'Music sync is not configured' },
      { status: 503, headers: NO_STORE_HEADERS }
    )
  }

  const providedToken = extractBearerToken(req.headers.get('authorization'))
  if (!providedToken || !constantTimeTokenMatch(expectedToken, providedToken)) {
    return NextResponse.json(
      { error: 'Unauthorized' },
      { status: 401, headers: NO_STORE_HEADERS }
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

  const sanitized = validateNowPlayingPayload(parsed)
  if (!sanitized) {
    return NextResponse.json(
      { error: 'Invalid now-playing payload' },
      { status: 400, headers: NO_STORE_HEADERS }
    )
  }

  saveNowPlaying(sanitized)
  return NextResponse.json({ ok: true }, { status: 200, headers: NO_STORE_HEADERS })
}
