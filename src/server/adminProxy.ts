import { NextRequest, NextResponse } from 'next/server'
import { getRole } from '@/server/auth'
import { fetchAgent } from '@/server/agentClient'
import { filterQuerySearch } from '@/features/admin/adminRoutes'

const ADMIN_PROXY_TIMEOUT_MS = 55_000

/**
 * 转发到 agent 的 /admin/* 接口，先在 my-web 服务端校验 owner，不通过直接拒绝，
 * 不转发到 agent。错误响应仅返回安全提示，不把内部服务地址或环境变量信息泄露给客户端。
 */
export async function proxyToAgent(
  req: NextRequest,
  path: string,
  init?: {
    method?: string
    body?: string
    allowedQueryParams?: readonly string[]
    /** 调用方已完成 owner 校验时可跳过重复 JWT 验签，默认仍执行校验以保证纵深安全 */
    skipAuthCheck?: boolean
  }
): Promise<NextResponse> {
  if (!init?.skipAuthCheck) {
    const role = await getRole(req)
    if (role !== 'owner') {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
    }
  }

  try {
    const safeSearch = filterQuerySearch(req.nextUrl.searchParams, init?.allowedQueryParams)
    const agentResponse = await fetchAgent(path, {
      method: init?.method,
      body: init?.body,
      search: safeSearch,
      timeoutMs: ADMIN_PROXY_TIMEOUT_MS,
    })
    const { status } = agentResponse

    if (status === 204 || status === 205 || status === 304) {
      return new NextResponse(null, { status, headers: { 'Cache-Control': 'no-store' } })
    }

    // 拦截上游意外 3xx 重定向，避免跟随跳转或向客户端透出内部 Location 头
    if (status >= 300 && status < 400) {
      return NextResponse.json(
        { error: '上游服务返回异常响应，请稍后重试' },
        { status: 502, headers: { 'Cache-Control': 'no-store' } }
      )
    }

    const contentType = agentResponse.headers.get('content-type') ?? ''
    if (contentType.includes('application/json')) {
      const data = await agentResponse.json()
      return NextResponse.json(data, { status, headers: { 'Cache-Control': 'no-store' } })
    }

    // 非 JSON（例如反向代理返回的 HTML 错误页）：不原样回显 HTML 细节，避免泄露后端组件信息
    if (!agentResponse.ok) {
      return NextResponse.json(
        { error: '上游服务返回异常响应，请稍后重试' },
        { status, headers: { 'Cache-Control': 'no-store' } }
      )
    }

    const text = await agentResponse.text()
    return new NextResponse(text, {
      status,
      headers: {
        'Content-Type': 'text/plain; charset=utf-8',
        'Cache-Control': 'no-store',
      },
    })
  } catch (error) {
    console.error('Admin proxy error:', error)
    if (error instanceof Error && error.name === 'TimeoutError') {
      return NextResponse.json(
        { error: '请求超时，后台可能仍在处理中，请稍后重试' },
        { status: 504, headers: { 'Cache-Control': 'no-store' } }
      )
    }
    return NextResponse.json(
      { error: '后台服务暂时不可用，请稍后重试' },
      { status: 500, headers: { 'Cache-Control': 'no-store' } }
    )
  }
}
