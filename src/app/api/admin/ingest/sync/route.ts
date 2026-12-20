import { NextRequest, NextResponse } from 'next/server'
import { getRole } from '@/server/auth'
import { verifySameOrigin } from '@/server/csrf'
import { proxyToAgent } from '@/server/adminProxy'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'
export const maxDuration = 60

const NO_STORE_HEADERS = {
  'Cache-Control': 'no-store',
} as const

export async function POST(req: NextRequest) {
  const role = await getRole(req)
  if (role !== 'owner') {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401, headers: NO_STORE_HEADERS })
  }

  if (!verifySameOrigin(req, { requireExplicitOrigin: true })) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403, headers: NO_STORE_HEADERS })
  }

  return proxyToAgent(req, '/admin/ingest/sync', {
    method: 'POST',
    skipAuthCheck: true,
  })
}
