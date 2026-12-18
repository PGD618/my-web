import { NextRequest } from 'next/server'

function getExpectedHost(req: NextRequest): string | null {
  const forwardedHost = req.headers.get('x-forwarded-host')?.split(',')[0]?.trim()
  const host = forwardedHost || req.headers.get('host')?.trim() || req.nextUrl.host
  return host ? host.toLowerCase() : null
}

function parseUrlHost(raw: string | null): string | null {
  if (!raw) return null
  try {
    return new URL(raw).host.toLowerCase()
  } catch {
    return null
  }
}

/**
 * 服务端同源校验（CSRF 纵深防御，配合 HttpOnly + SameSite Cookie 使用）：
 * 1. 若存在 Sec-Fetch-Site 且不为 same-origin / none，直接拒绝；
 * 2. 若存在 Origin，其 host 必须与当前请求 host 严格一致；
 * 3. 若 Origin 缺失但存在 Referer，其 host 必须与当前请求 host 严格一致；
 * 4. requireExplicitOrigin=true 时（用于带 Cookie 的后台写操作），要求至少提供同源 Origin 或 Sec-Fetch-Site: same-origin。
 */
export function verifySameOrigin(
  req: NextRequest,
  options: { requireExplicitOrigin?: boolean } = {}
): boolean {
  const secFetchSite = req.headers.get('sec-fetch-site')?.trim().toLowerCase()
  if (secFetchSite && secFetchSite !== 'same-origin' && secFetchSite !== 'none') {
    return false
  }

  const expectedHost = getExpectedHost(req)
  if (!expectedHost) return false

  const originHeader = req.headers.get('origin')
  if (originHeader) {
    const originHost = parseUrlHost(originHeader)
    return originHost !== null && originHost === expectedHost
  }

  const refererHeader = req.headers.get('referer')
  if (refererHeader) {
    const refererHost = parseUrlHost(refererHeader)
    return refererHost !== null && refererHost === expectedHost
  }

  if (options.requireExplicitOrigin) {
    return secFetchSite === 'same-origin'
  }

  return true
}
