import { NextRequest, NextResponse } from 'next/server'
import { getRole } from '@/server/auth'
import { getPrivateApps, probePrivateAppInfo } from '@/server/privateApps'
import type { PrivateAppProbeResult, PrivateAppStatus } from '@/features/admin/types'

/**
 * 仅站主可调用的私人服务在线状态与实时版本探测接口。
 * 未登录直接 403，不在响应里暴露任何私人应用信息。
 */
export async function GET(req: NextRequest) {
  const role = await getRole(req)
  if (role !== 'owner') {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
  }

  const apps = getPrivateApps()
  const probed = await Promise.all(
    apps.map(async app => [app.id, await probePrivateAppInfo(app)] as const)
  )

  const details: Record<string, PrivateAppProbeResult> = Object.fromEntries(probed)
  const statuses: Record<string, PrivateAppStatus> = Object.fromEntries(
    probed.map(([id, info]) => [id, info.status])
  )

  return NextResponse.json(
    { statuses, details },
    { headers: { 'Cache-Control': 'no-store' } }
  )
}
