import { NextRequest, NextResponse } from 'next/server'
import { ADMIN_SESSION_COOKIE } from '@/server/auth'
import { verifySameOrigin } from '@/server/csrf'

const NO_STORE_HEADERS = { 'Cache-Control': 'no-store' } as const

export async function POST(req: NextRequest) {
  if (!verifySameOrigin(req, { requireExplicitOrigin: true })) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403, headers: NO_STORE_HEADERS })
  }

  const response = NextResponse.json({ ok: true }, { headers: NO_STORE_HEADERS })
  response.cookies.set(ADMIN_SESSION_COOKIE, '', {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'strict',
    path: '/',
    maxAge: 0,
  })
  return response
}
