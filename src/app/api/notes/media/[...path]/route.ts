import { NextRequest, NextResponse } from 'next/server'
import { buildSameOriginUrl } from '@/server/privateApps'
import {
  isSafeImageMime,
  resolvePublicMemosBaseUrl,
  sanitizeRelativeMemosFilePath,
} from '@/server/publicMemos'
import { PayloadTooLargeError, readBoundedBytes } from '@/server/requestBody'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

const MEDIA_PROXY_TIMEOUT_MS = 8000
const MAX_MEDIA_BYTES = 10 * 1024 * 1024

const ERROR_HEADERS = {
  'Cache-Control': 'no-store',
  'X-Robots-Tag': 'noindex, nofollow',
  'Cross-Origin-Resource-Policy': 'same-origin',
} as const

type Context = { params: Promise<{ path: string[] }> }

function hasUnsafeSegment(seg: string): boolean {
  if (
    !seg ||
    seg === '.' ||
    seg === '..' ||
    seg.includes('/') ||
    seg.includes('\\') ||
    /[\u0000-\u001f\u007f]/.test(seg)
  ) {
    return true
  }
  try {
    const decoded = decodeURIComponent(seg)
    if (
      decoded === '.' ||
      decoded === '..' ||
      decoded.includes('/') ||
      decoded.includes('\\') ||
      decoded.includes('..') ||
      /[\u0000-\u001f\u007f]/.test(decoded)
    ) {
      return true
    }
  } catch {
    // 非法百分号序列直接拒绝，防止上游宽容解码引发路径穿越
    return true
  }
  return false
}

/**
 * 公开随记附件同源只读媒体代理：
 * - 隐藏底层 Memos 源站域名（即便 PUBLIC_MEMOS_ENABLED=true 复用 PRIVATE_MEMOS_URL，访客侧也零暴露）；
 * - 严格匿名请求（绝不发送 Authorization / Cookie）、禁止跟随重定向、仅放行安全光栅图片（拒绝 SVG/HTML）并限制单图体积。
 */
export async function GET(req: NextRequest, { params }: Context) {
  const baseUrl = resolvePublicMemosBaseUrl(process.env)
  if (!baseUrl) {
    return NextResponse.json({ error: 'Not found' }, { status: 404, headers: ERROR_HEADERS })
  }

  const { path } = await params
  if (!Array.isArray(path) || path.length < 3 || path.length > 5) {
    return NextResponse.json({ error: 'Invalid media path' }, { status: 400, headers: ERROR_HEADERS })
  }

  for (const seg of path) {
    if (typeof seg !== 'string' || hasUnsafeSegment(seg)) {
      return NextResponse.json({ error: 'Invalid media path' }, { status: 400, headers: ERROR_HEADERS })
    }
  }

  const candidatePath = `/${path.map(seg => encodeURIComponent(seg)).join('/')}`
  const safeRelativePath = sanitizeRelativeMemosFilePath(candidatePath)
  if (!safeRelativePath) {
    return NextResponse.json({ error: 'Invalid media path' }, { status: 400, headers: ERROR_HEADERS })
  }

  const baseUpstreamUrl = buildSameOriginUrl(baseUrl, safeRelativePath)
  if (!baseUpstreamUrl) {
    return NextResponse.json({ error: 'Invalid media path' }, { status: 400, headers: ERROR_HEADERS })
  }

  const upstreamTarget = new URL(baseUpstreamUrl)
  if (req.nextUrl.searchParams.get('thumbnail') === 'true') {
    upstreamTarget.searchParams.set('thumbnail', 'true')
  }

  try {
    const upstream = await fetch(upstreamTarget.toString(), {
      method: 'GET',
      headers: { Accept: 'image/*' },
      cache: 'no-store',
      redirect: 'manual',
      signal: AbortSignal.timeout(MEDIA_PROXY_TIMEOUT_MS),
    })

    if (upstream.status >= 300 && upstream.status < 400) {
      return NextResponse.json({ error: 'Upstream redirect blocked' }, { status: 502, headers: ERROR_HEADERS })
    }

    if (upstream.status === 404) {
      return NextResponse.json({ error: 'Not found' }, { status: 404, headers: ERROR_HEADERS })
    }

    if (!upstream.ok) {
      return NextResponse.json({ error: 'Media unavailable' }, { status: 502, headers: ERROR_HEADERS })
    }

    const rawContentType = upstream.headers.get('content-type') ?? ''
    if (!isSafeImageMime(rawContentType)) {
      try {
        await upstream.body?.cancel()
      } catch {
        // ignore cancel error
      }
      return NextResponse.json({ error: 'Unsupported media type' }, { status: 415, headers: ERROR_HEADERS })
    }

    const normalizedMime = rawContentType.trim().toLowerCase().split(';')[0]?.trim() || 'application/octet-stream'
    const bytes = await readBoundedBytes(upstream, MAX_MEDIA_BYTES)

    return new NextResponse(bytes, {
      status: 200,
      headers: {
        'Content-Type': normalizedMime,
        'Content-Length': String(bytes.byteLength),
        'X-Content-Type-Options': 'nosniff',
        'Content-Security-Policy': "default-src 'none'; sandbox",
        'Cross-Origin-Resource-Policy': 'same-origin',
        'X-Robots-Tag': 'noindex, nofollow',
        'Cache-Control': 'public, max-age=300, s-maxage=3600, stale-while-revalidate=86400',
      },
    })
  } catch (error) {
    if (error instanceof PayloadTooLargeError) {
      return NextResponse.json({ error: 'Media too large' }, { status: 413, headers: ERROR_HEADERS })
    }
    const timedOut = error instanceof Error && error.name === 'TimeoutError'
    return NextResponse.json(
      { error: timedOut ? 'Media request timed out' : 'Media unavailable' },
      { status: timedOut ? 504 : 502, headers: ERROR_HEADERS }
    )
  }
}
