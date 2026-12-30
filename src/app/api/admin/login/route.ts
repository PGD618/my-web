import { NextRequest, NextResponse } from 'next/server'
import bcrypt from 'bcrypt'
import { signSessionToken, ADMIN_SESSION_COOKIE, SESSION_MAX_AGE_SECONDS } from '@/server/auth'
import { verifySameOrigin } from '@/server/csrf'
import { clearAttempts, getClientKey, isRateLimited, recordFailedAttempt } from '@/server/rateLimit'
import { PayloadTooLargeError, readBoundedText } from '@/server/requestBody'

const MAX_PASSWORD_LENGTH = 256
const MAX_LOGIN_BODY_BYTES = 4 * 1024
const NO_STORE_HEADERS = { 'Cache-Control': 'no-store' } as const

export async function POST(req: NextRequest) {
  if (!verifySameOrigin(req, { requireExplicitOrigin: true })) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403, headers: NO_STORE_HEADERS })
  }

  const clientKey = getClientKey(req)

  if (isRateLimited(clientKey)) {
    return NextResponse.json(
      { error: 'Too many attempts, please try again later' },
      { status: 429, headers: NO_STORE_HEADERS }
    )
  }

  let rawBody: string
  try {
    rawBody = await readBoundedText(req, MAX_LOGIN_BODY_BYTES)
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

  let payload: unknown
  try {
    payload = JSON.parse(rawBody)
  } catch {
    return NextResponse.json(
      { error: 'Invalid request body' },
      { status: 400, headers: NO_STORE_HEADERS }
    )
  }

  const password =
    payload && typeof payload === 'object' && 'password' in payload
      ? (payload as { password?: unknown }).password
      : undefined

  if (typeof password !== 'string' || password.length === 0 || password.length > MAX_PASSWORD_LENGTH) {
    recordFailedAttempt(clientKey)
    return NextResponse.json({ error: 'Invalid password' }, { status: 401, headers: NO_STORE_HEADERS })
  }

  const passwordHash = process.env.ADMIN_PASSWORD_HASH
  if (!passwordHash) {
    console.error('Missing ADMIN_PASSWORD_HASH environment variable')
    return NextResponse.json(
      { error: 'Authentication service unavailable' },
      { status: 500, headers: NO_STORE_HEADERS }
    )
  }

  const matches = await bcrypt.compare(password, passwordHash)
  if (!matches) {
    recordFailedAttempt(clientKey)
    return NextResponse.json({ error: 'Invalid password' }, { status: 401, headers: NO_STORE_HEADERS })
  }

  clearAttempts(clientKey)

  const token = await signSessionToken()

  const response = NextResponse.json({ ok: true }, { headers: NO_STORE_HEADERS })
  response.cookies.set(ADMIN_SESSION_COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'strict',
    path: '/',
    maxAge: SESSION_MAX_AGE_SECONDS,
  })
  return response
}
