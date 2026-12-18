const LOGIN_WINDOW_MS = 15 * 60 * 1000
const LOGIN_MAX_ATTEMPTS = 5
const LOGIN_GLOBAL_MAX_ATTEMPTS = 30

const CHAT_WINDOW_MS = 5 * 60 * 1000
const CHAT_MAX_REQUESTS = 20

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
}

const loginPerIpLimiter = new SlidingWindowLimiter(LOGIN_WINDOW_MS, LOGIN_MAX_ATTEMPTS)
const loginGlobalLimiter = new SlidingWindowLimiter(LOGIN_WINDOW_MS, LOGIN_GLOBAL_MAX_ATTEMPTS, 4)
const chatGuestLimiter = new SlidingWindowLimiter(CHAT_WINDOW_MS, CHAT_MAX_REQUESTS)

const GLOBAL_LOGIN_KEY = '__global_login__'

export function isRateLimited(key: string): boolean {
  return loginPerIpLimiter.isLimited(key) || loginGlobalLimiter.isLimited(GLOBAL_LOGIN_KEY)
}

export function recordFailedAttempt(key: string): void {
  loginPerIpLimiter.record(key)
  loginGlobalLimiter.record(GLOBAL_LOGIN_KEY)
}

export function clearAttempts(key: string): void {
  loginPerIpLimiter.clear(key)
}

export function consumeChatQuota(key: string): { allowed: boolean; retryAfterSec: number } {
  return chatGuestLimiter.consume(key)
}

/**
 * 优先信任由平台边缘节点注入、客户端不可伪造的 IP 头（Vercel 的 x-real-ip / x-vercel-forwarded-for），
 * 再回退到 x-forwarded-for，避免攻击者通过轮换伪造 X-Forwarded-For 绕过限速。
 */
export function getClientKey(req: Request): string {
  const realIp = req.headers.get('x-real-ip')?.trim()
  if (realIp) return realIp.slice(0, 64)

  const vercelForwarded = req.headers.get('x-vercel-forwarded-for')?.split(',')[0]?.trim()
  if (vercelForwarded) return vercelForwarded.slice(0, 64)

  const forwardedFor = req.headers.get('x-forwarded-for')?.split(',')[0]?.trim()
  if (forwardedFor) return forwardedFor.slice(0, 64)

  return 'unknown'
}
