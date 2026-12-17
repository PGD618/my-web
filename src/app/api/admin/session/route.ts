import { NextRequest, NextResponse } from 'next/server'
import { getRole } from '@/server/auth'

/**
 * 极轻量的会话探测接口：仅返回当前浏览器是否持有有效的 owner 会话，
 * 不返回任何私人服务地址或敏感数据，供侧边栏判断是否亮起站主隐形入口小点。
 */
export async function GET(req: NextRequest) {
  const role = await getRole(req)
  return NextResponse.json(
    { authenticated: role === 'owner' },
    { headers: { 'Cache-Control': 'no-store' } }
  )
}
