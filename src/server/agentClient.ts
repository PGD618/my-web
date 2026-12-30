import { buildSameOriginUrl } from '@/server/privateApps'

// 只在服务端使用：读取 agent 地址和服务令牌，构造带 X-Service-Token 的请求。
// adminProxy 和 /api/chat 共用，不要在客户端组件里 import。

export class AgentConfigError extends Error {}

function sanitizeAgentBaseUrl(raw: string | undefined): string {
  const trimmed = raw?.trim()
  if (!trimmed) {
    throw new AgentConfigError('Missing AI_AGENT_URL environment variable')
  }
  let parsed: URL
  try {
    parsed = new URL(trimmed)
  } catch {
    throw new AgentConfigError('Invalid AI_AGENT_URL environment variable')
  }
  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    throw new AgentConfigError('Invalid AI_AGENT_URL protocol')
  }
  if (parsed.username || parsed.password) {
    throw new AgentConfigError('AI_AGENT_URL must not contain embedded credentials')
  }
  return `${parsed.origin}${parsed.pathname}`.replace(/\/$/, '')
}

function getAgentConfig(): { url: string; serviceToken: string } {
  const url = sanitizeAgentBaseUrl(process.env.AI_AGENT_URL)
  const serviceToken = process.env.AI_AGENT_SERVICE_TOKEN?.trim()
  if (!serviceToken) {
    throw new AgentConfigError('Missing AI_AGENT_SERVICE_TOKEN environment variable')
  }
  return { url, serviceToken }
}

/**
 * 向 agent 发请求。path 以 / 开头（如 `/chat`、`/admin/memories`），
 * search 是原样附加的查询串（含或不含 `?` 都行）。环境变量缺失或目标跨源时抛 AgentConfigError。
 * 强制设置 `redirect: 'manual'`，防止上游意外 3xx 跨源重定向时将自定义头 `X-Service-Token` 跨跳泄露。
 */
export async function fetchAgent(
  path: string,
  init: {
    method?: string
    body?: string
    search?: string
    headers?: Record<string, string>
    timeoutMs?: number
    signal?: AbortSignal
  } = {}
): Promise<Response> {
  const { url, serviceToken } = getAgentConfig()
  const safeTarget = buildSameOriginUrl(url, path)
  if (!safeTarget) {
    throw new AgentConfigError('Invalid agent request path')
  }
  const target = new URL(safeTarget)
  if (init.search) target.search = init.search

  let signal: AbortSignal | undefined
  if (init.signal && init.timeoutMs) {
    signal = AbortSignal.any([init.signal, AbortSignal.timeout(init.timeoutMs)])
  } else if (init.signal) {
    signal = init.signal
  } else if (init.timeoutMs) {
    signal = AbortSignal.timeout(init.timeoutMs)
  }

  return fetch(target, {
    method: init.method ?? 'GET',
    headers: {
      ...init.headers,
      'Content-Type': 'application/json',
      'X-Service-Token': serviceToken,
    },
    body: init.body,
    cache: 'no-store',
    redirect: 'manual',
    // 不设超时时，agent 或中间的反向代理卡住会让整个请求挂到平台超时，前端只能看到空错误
    signal,
  })
}
