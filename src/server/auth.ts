import { NextRequest } from 'next/server'
import { SignJWT, jwtVerify } from 'jose'

const COOKIE_NAME = 'admin_session'
/** 登录会话时长（秒），JWT 过期时间和 cookie maxAge 共用，改一处即可 */
export const SESSION_MAX_AGE_SECONDS = 7 * 24 * 60 * 60
export const JWT_ISSUER = 'pgd618-my-web'
export const JWT_AUDIENCE = 'pgd618-admin'

const RECOMMENDED_MIN_SECRET_LENGTH = 32
const HARD_MIN_SECRET_LENGTH = 16
let warnedShortSecret = false

function getSecretKey() {
  const secret = process.env.JWT_SECRET
  if (!secret) {
    throw new Error('Missing JWT_SECRET environment variable')
  }
  if (secret.trim().length < HARD_MIN_SECRET_LENGTH && process.env.NODE_ENV === 'production') {
    throw new Error(`JWT_SECRET must be at least ${HARD_MIN_SECRET_LENGTH} characters in production`)
  }
  if (secret.length < RECOMMENDED_MIN_SECRET_LENGTH && !warnedShortSecret) {
    warnedShortSecret = true
    console.warn(
      `[auth] JWT_SECRET is shorter than ${RECOMMENDED_MIN_SECRET_LENGTH} characters; please rotate to a 32+ byte random secret.`
    )
  }
  return new TextEncoder().encode(secret)
}

export async function signSessionToken(): Promise<string> {
  return new SignJWT({ role: 'owner' })
    .setProtectedHeader({ alg: 'HS256' })
    .setIssuer(JWT_ISSUER)
    .setAudience(JWT_AUDIENCE)
    .setIssuedAt()
    .setExpirationTime(`${SESSION_MAX_AGE_SECONDS}s`)
    .sign(getSecretKey())
}

async function resolveRole(token: string | undefined): Promise<'owner' | 'guest'> {
  if (!token) {
    return 'guest'
  }

  try {
    const { payload } = await jwtVerify(token, getSecretKey(), {
      algorithms: ['HS256'],
      issuer: JWT_ISSUER,
      audience: JWT_AUDIENCE,
    })
    return payload.role === 'owner' ? 'owner' : 'guest'
  } catch {
    return 'guest'
  }
}

export async function getRole(request: NextRequest): Promise<'owner' | 'guest'> {
  return resolveRole(request.cookies.get(COOKIE_NAME)?.value)
}

/**
 * 给服务端组件用（没有 NextRequest，只能从 next/headers 的 cookies() 读）。
 * 复用同一套 JWT 验签逻辑，不重复实现。
 */
export async function getRoleFromCookies(
  cookieStore: Pick<Awaited<ReturnType<typeof import('next/headers').cookies>>, 'get'>
): Promise<'owner' | 'guest'> {
  return resolveRole(cookieStore.get(COOKIE_NAME)?.value)
}

export const ADMIN_SESSION_COOKIE = COOKIE_NAME
