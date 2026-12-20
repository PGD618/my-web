import { NextRequest } from 'next/server'
import { site } from '@/data/site'

function parseHttpOrigin(raw: string | null | undefined): { origin: string; host: string } | null {
  if (!raw) return null
  const trimmed = raw.trim()
  if (!trimmed || trimmed === 'null') return null
  try {
    const parsed = new URL(trimmed)
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return null
    }
    return {
      origin: parsed.origin.toLowerCase(),
      host: parsed.host.toLowerCase(),
    }
  } catch {
    return null
  }
}

function parseHostnameToHttpsOrigin(raw: string | undefined): { origin: string; host: string } | null {
  const trimmed = raw?.trim()
  if (!trimmed) return null
  const withScheme = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`
  return parseHttpOrigin(withScheme)
}

/**
 * 构建受信任的公开站点 Origin 白名单：
 * 仅来自环境变量（NEXT_PUBLIC_SITE_URL / VERCEL_URL / VERCEL_PROJECT_PRODUCTION_URL）与静态站点配置 site.url，
 * 绝不盲信客户端可伪造的 X-Forwarded-Host。
 */
function getTrustedConfiguredOrigins(): Map<string, string> {
  const byHost = new Map<string, string>()

  const candidates = [
    parseHttpOrigin(process.env.NEXT_PUBLIC_SITE_URL) ?? parseHttpOrigin(site.url),
    parseHostnameToHttpsOrigin(process.env.VERCEL_URL),
    parseHostnameToHttpsOrigin(process.env.VERCEL_PROJECT_PRODUCTION_URL),
  ]

  for (const item of candidates) {
    if (item && !byHost.has(item.host)) {
      byHost.set(item.host, item.origin)
    }
  }

  return byHost
}

function getAllowedOrigins(req: NextRequest): Set<string> {
  const allowed = new Set<string>()
  const trustedByHost = getTrustedConfiguredOrigins()

  const reqOrigin = parseHttpOrigin(req.nextUrl.origin)
  if (reqOrigin) {
    allowed.add(reqOrigin.origin)
    // 若反向代理在 HTTPS 终止后以 HTTP 转发同一受信任域名，仅允许白名单内该域名的合法 scheme
    const trustedForReqHost = trustedByHost.get(reqOrigin.host)
    if (trustedForReqHost) {
      allowed.add(trustedForReqHost)
    }
  }

  // 反向代理场景（如 Nginx -> 127.0.0.1:3000）：
  // 仅当 x-forwarded-host 命中受信任白名单域名时，才将白名单中对应的安全 Origin 纳入允许集合，
  // 杜绝攻击者伪造 `X-Forwarded-Host: evil.example` 绕过同源校验。
  const forwardedHost = req.headers.get('x-forwarded-host')?.split(',')[0]?.trim().toLowerCase()
  if (forwardedHost) {
    const trustedOrigin = trustedByHost.get(forwardedHost)
    if (trustedOrigin) {
      allowed.add(trustedOrigin)
    }
  }

  return allowed
}

/**
 * 服务端同源校验（CSRF 纵深防御，配合 HttpOnly + SameSite=Strict Cookie 使用）：
 * 1. 若存在 Sec-Fetch-Site 且不为 same-origin / none，直接拒绝；
 * 2. 若存在 Origin，必须校验完整协议 + 主机（scheme + host）命中允许的同源集合；
 * 3. 若 Origin 缺失但存在 Referer，其完整 Origin 必须命中允许的同源集合；
 * 4. requireExplicitOrigin=true 时（用于带 Cookie 的后台写操作与 /api/chat），
 *    要求至少提供同源 Origin / Referer 或 Sec-Fetch-Site: same-origin。
 */
export function verifySameOrigin(
  req: NextRequest,
  options: { requireExplicitOrigin?: boolean } = {}
): boolean {
  const secFetchSite = req.headers.get('sec-fetch-site')?.trim().toLowerCase()
  if (secFetchSite && secFetchSite !== 'same-origin' && secFetchSite !== 'none') {
    return false
  }

  const allowedOrigins = getAllowedOrigins(req)
  if (allowedOrigins.size === 0) return false

  const originHeader = req.headers.get('origin')
  if (originHeader !== null) {
    const parsedOrigin = parseHttpOrigin(originHeader)
    return parsedOrigin !== null && allowedOrigins.has(parsedOrigin.origin)
  }

  const refererHeader = req.headers.get('referer')
  if (refererHeader !== null) {
    const parsedReferer = parseHttpOrigin(refererHeader)
    return parsedReferer !== null && allowedOrigins.has(parsedReferer.origin)
  }

  if (options.requireExplicitOrigin) {
    return secFetchSite === 'same-origin'
  }

  return true
}
