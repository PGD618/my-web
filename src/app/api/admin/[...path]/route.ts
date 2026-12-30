import { NextRequest, NextResponse } from 'next/server'
import { getRole } from '@/server/auth'
import { verifySameOrigin } from '@/server/csrf'
import { proxyToAgent } from '@/server/adminProxy'
import { PayloadTooLargeError, readBoundedText } from '@/server/requestBody'
import { matchAdminRoute } from '@/features/admin/adminRoutes'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'
// /admin/memories/narrative 冷启动需等待 LLM 生成，拉齐 /api/chat 的 60s 平台上限
export const maxDuration = 60

const MAX_ADMIN_BODY_BYTES = 32 * 1024

type Context = { params: Promise<{ path: string[] }> }

async function handle(req: NextRequest, { params }: Context) {
  // 先鉴权再匹配白名单路由，避免未登录探测者通过 403/404 差异枚举后台接口
  const role = await getRole(req)
  if (role !== 'owner') {
    return NextResponse.json(
      { error: 'Forbidden' },
      { status: 403, headers: { 'Cache-Control': 'no-store' } }
    )
  }

  if (req.method !== 'GET' && !verifySameOrigin(req, { requireExplicitOrigin: true })) {
    return NextResponse.json(
      { error: 'Forbidden' },
      { status: 403, headers: { 'Cache-Control': 'no-store' } }
    )
  }

  const { path } = await params
  const match = matchAdminRoute(req.method, path)
  if (!match) {
    return NextResponse.json(
      { error: 'Not found' },
      { status: 404, headers: { 'Cache-Control': 'no-store' } }
    )
  }

  let body: string | undefined
  if (match.route.forwardBody) {
    try {
      body = await readBoundedText(req, MAX_ADMIN_BODY_BYTES)
    } catch (error) {
      if (error instanceof PayloadTooLargeError) {
        return NextResponse.json(
          { error: 'Payload too large' },
          { status: 413, headers: { 'Cache-Control': 'no-store' } }
        )
      }
      return NextResponse.json(
        { error: 'Invalid request body' },
        { status: 400, headers: { 'Cache-Control': 'no-store' } }
      )
    }
  }

  return proxyToAgent(req, match.agentPath, {
    method: req.method,
    body,
    allowedQueryParams: match.route.allowedQueryParams,
    skipAuthCheck: true,
  })
}

export const GET = handle
export const POST = handle
export const DELETE = handle
