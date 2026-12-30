const LOGIN_WINDOW_MS = 15 * 60 * 1000
const LOGIN_MAX_ATTEMPTS = 5
const LOGIN_SUBNET_MAX_ATTEMPTS = 25
const LOGIN_GLOBAL_MAX_ATTEMPTS = 100
/** 当全局处于高频撞库攻击态时，已失败过的 IP 收紧为 2 次即锁定，但永不封锁干净 IP（防外部爆破自锁站主） */
const LOGIN_UNDER_ATTACK_PER_IP_MAX = 2

const CHAT_WINDOW_MS = 5 * 60 * 1000
const CHAT_MAX_REQUESTS = 20
export const CHAT_MAX_CONCURRENT_PER_IP = 2
export const CHAT_MAX_CONCURRENT_GLOBAL_GUEST = 20

const MAX_TRACKED_KEYS = 5000

/**
 * 带容量上限与过期清理的进程内滑动窗口限速器：
 * - 单实例/Serverless 热实例内直接拦住高频爆破与刷接口；
 * - 超出 MAX_TRACKED_KEYS 时先清理过期条目、再按插入顺序淘汰最旧键，避免伪造 IP 触发内存泄露。
 */
export class SlidingWindowLimiter {
  private readonly buckets = new Map<string, number[]>()

  constructor(
    private readonly windowMs: number,
    private readonly maxAttempts: number,
    private readonly maxKeys: number = MAX_TRACKED_KEYS
  ) {}

  private prune(now: number): void {
    for (const [k, list] of this.buckets) {
      const fresh = list.filter(t => now - t < this.windowMs)
      if (fresh.length === 0) {
        this.buckets.delete(k)
      } else {
        this.buckets.set(k, fresh)
      }
    }
    while (this.buckets.size > this.maxKeys) {
      const oldestKey = this.buckets.keys().next().value
      if (oldestKey === undefined) break
      this.buckets.delete(oldestKey)
    }
  }

  private getFresh(key: string, now: number): number[] {
    const existing = this.buckets.get(key)
    if (!existing) return []
    const fresh = existing.filter(t => now - t < this.windowMs)
    if (fresh.length === 0) {
      this.buckets.delete(key)
    } else {
      this.buckets.set(key, fresh)
    }
    return fresh
  }

  count(key: string, now: number = Date.now()): number {
    return this.getFresh(key, now).length
  }

  isLimited(key: string, now: number = Date.now()): boolean {
    return this.getFresh(key, now).length >= this.maxAttempts
  }

  record(key: string, now: number = Date.now()): void {
    const fresh = this.getFresh(key, now)
    fresh.push(now)
    this.buckets.set(key, fresh)
    if (this.buckets.size > this.maxKeys) {
      this.prune(now)
    }
  }

  /** 原子检查并消耗一次配额（适合 /api/chat 请求限速），返回是否允许及建议等待秒数 */
  consume(key: string, now: number = Date.now()): { allowed: boolean; retryAfterSec: number } {
    const fresh = this.getFresh(key, now)
    if (fresh.length >= this.maxAttempts) {
      const oldest = fresh[0] ?? now
      const retryAfterSec = Math.max(1, Math.ceil((oldest + this.windowMs - now) / 1000))
      return { allowed: false, retryAfterSec }
    }
    fresh.push(now)
    this.buckets.set(key, fresh)
    if (this.buckets.size > this.maxKeys) {
      this.prune(now)
    }
    return { allowed: true, retryAfterSec: 0 }
  }

  clear(key: string): void {
    this.buckets.delete(key)
  }

  resetAll(): void {
    this.buckets.clear()
  }
}

const loginPerIpLimiter = new SlidingWindowLimiter(LOGIN_WINDOW_MS, LOGIN_MAX_ATTEMPTS)
const loginSubnetLimiter = new SlidingWindowLimiter(LOGIN_WINDOW_MS, LOGIN_SUBNET_MAX_ATTEMPTS)
const loginGlobalLimiter = new SlidingWindowLimiter(LOGIN_WINDOW_MS, LOGIN_GLOBAL_MAX_ATTEMPTS, 4)
const chatGuestLimiter = new SlidingWindowLimiter(CHAT_WINDOW_MS, CHAT_MAX_REQUESTS)

const activeGuestStreamsPerIp = new Map<string, number>()
let activeGuestStreamsTotal = 0

const GLOBAL_LOGIN_KEY = '__global_login__'

/** 将 IPv4 聚合到 /24、IPv6 聚合到前 3 段，用于抵御同网段分布式爆破而不波及站主 IP */
function extractSubnetKey(key: string): string | null {
  const ipv4Match = key.match(/^(\d{1,3}\.\d{1,3}\.\d{1,3})\.\d{1,3}$/)
  if (ipv4Match) {
    return `v4:${ipv4Match[1]}`
  }
  if (key.includes(':')) {
    const segments = key.toLowerCase().split(':').filter(Boolean)
    if (segments.length >= 3) {
      return `v6:${segments.slice(0, 3).join(':')}`
    }
  }
  return null
}

export function isRateLimited(key: string): boolean {
  if (loginPerIpLimiter.isLimited(key)) {
    return true
  }

  const subnetKey = extractSubnetKey(key)
  if (subnetKey && loginSubnetLimiter.isLimited(subnetKey)) {
    return true
  }

  // 全局撞库防御：不封锁尚未出错的干净 IP（避免外部爆破触发自锁 DoS），
  // 仅对已在窗口内出错达阈值的 IP 收紧限流。
  if (
    loginGlobalLimiter.isLimited(GLOBAL_LOGIN_KEY) &&
    loginPerIpLimiter.count(key) >= LOGIN_UNDER_ATTACK_PER_IP_MAX
  ) {
    return true
  }

  return false
}

export function recordFailedAttempt(key: string): void {
  loginPerIpLimiter.record(key)
  const subnetKey = extractSubnetKey(key)
  if (subnetKey) {
    loginSubnetLimiter.record(subnetKey)
  }
  loginGlobalLimiter.record(GLOBAL_LOGIN_KEY)
}

export function clearAttempts(key: string): void {
  loginPerIpLimiter.clear(key)
  const subnetKey = extractSubnetKey(key)
  if (subnetKey) {
    loginSubnetLimiter.clear(subnetKey)
  }
  loginGlobalLimiter.clear(GLOBAL_LOGIN_KEY)
}

export function consumeChatQuota(key: string): { allowed: boolean; retryAfterSec: number } {
  return chatGuestLimiter.consume(key)
}

/**
 * 访客 SSE 并发连接护栏：限制单 IP 与全局匿名并发流数量，防止长悬挂流式请求耗尽连接与上游算力。
 * 返回幂等 release()，需在流结束、异常或客户端中断时调用。
 */
export function acquireChatStreamSlot(key: string): {
  allowed: boolean
  release: () => void
} {
  const currentPerIp = activeGuestStreamsPerIp.get(key) ?? 0
  if (
    currentPerIp >= CHAT_MAX_CONCURRENT_PER_IP ||
    activeGuestStreamsTotal >= CHAT_MAX_CONCURRENT_GLOBAL_GUEST
  ) {
    return { allowed: false, release: () => {} }
  }

  activeGuestStreamsPerIp.set(key, currentPerIp + 1)
  activeGuestStreamsTotal += 1

  let released = false
  return {
    allowed: true,
    release: () => {
      if (released) return
      released = true
      activeGuestStreamsTotal = Math.max(0, activeGuestStreamsTotal - 1)
      const count = activeGuestStreamsPerIp.get(key) ?? 0
      if (count <= 1) {
        activeGuestStreamsPerIp.delete(key)
      } else {
        activeGuestStreamsPerIp.set(key, count - 1)
      }
    },
  }
}

/** 仅供单元测试隔离状态使用 */
export function resetRateLimitersForTests(): void {
  loginPerIpLimiter.resetAll()
  loginSubnetLimiter.resetAll()
  loginGlobalLimiter.resetAll()
  chatGuestLimiter.resetAll()
  activeGuestStreamsPerIp.clear()
  activeGuestStreamsTotal = 0
}

function pickFirstEntry(header: string | null): string | null {
  if (!header) return null
  const first = header
    .split(',')
    .map(part => part.trim())
    .find(Boolean)
  return first ? first.slice(0, 64) : null
}

function pickRightmostEntry(header: string | null): string | null {
  if (!header) return null
  const parts = header
    .split(',')
    .map(part => part.trim())
    .filter(Boolean)
  const rightmost = parts[parts.length - 1]
  return rightmost ? rightmost.slice(0, 64) : null
}

/**
 * 客户端 IP 识别策略（防客户端伪造托管边缘头绕过限速）：
 * 1. 若配置了 `TRUSTED_IP_HEADER`（`vercel` | `cloudflare` | `x-real-ip` | `x-forwarded-for`），
 *    仅采信该单一受信任代理头；
 * 2. 未显式配置时按运行环境判定：
 *    - 仅当 `VERCEL === '1'` 时信任 `x-vercel-forwarded-for`（Vercel 边缘节点覆盖写入，非 Vercel 环境下忽略以防伪造）；
 *    - 仅当 `TRUST_CLOUDFLARE_HEADERS === 'true'` 时信任 `cf-connecting-ip`；
 *    - 自托管反向代理（Nginx / Caddy）默认读取 `x-real-ip`，回退到 `x-forwarded-for` 最右侧条目；
 * 3. 均不可用时回退为 `'unknown'`。
 */
export function getClientKey(
  req: Request,
  env: Record<string, string | undefined> = process.env
): string {
  const explicit = env.TRUSTED_IP_HEADER?.trim().toLowerCase()
  if (explicit === 'vercel' || explicit === 'x-vercel-forwarded-for') {
    return pickFirstEntry(req.headers.get('x-vercel-forwarded-for')) ?? 'unknown'
  }
  if (explicit === 'cloudflare' || explicit === 'cf-connecting-ip') {
    return pickFirstEntry(req.headers.get('cf-connecting-ip')) ?? 'unknown'
  }
  if (explicit === 'x-real-ip') {
    return pickFirstEntry(req.headers.get('x-real-ip')) ?? 'unknown'
  }
  if (explicit === 'x-forwarded-for' || explicit === 'xff-rightmost') {
    return pickRightmostEntry(req.headers.get('x-forwarded-for')) ?? 'unknown'
  }

  if (env.VERCEL === '1') {
    const vercelForwarded = pickFirstEntry(req.headers.get('x-vercel-forwarded-for'))
    if (vercelForwarded) return vercelForwarded
  }

  if (env.TRUST_CLOUDFLARE_HEADERS === 'true') {
    const cfConnectingIp = pickFirstEntry(req.headers.get('cf-connecting-ip'))
    if (cfConnectingIp) return cfConnectingIp
  }

  const realIp = pickFirstEntry(req.headers.get('x-real-ip'))
  if (realIp) return realIp

  const forwardedRightmost = pickRightmostEntry(req.headers.get('x-forwarded-for'))
  if (forwardedRightmost) return forwardedRightmost

  return 'unknown'
}
