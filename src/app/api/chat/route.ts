import { NextRequest } from 'next/server'
import { getRole } from '@/server/auth'
import { verifySameOrigin } from '@/server/csrf'
import { consumeChatQuota, getClientKey } from '@/server/rateLimit'
import { fetchAgent } from '@/server/agentClient'
import type { ChatMessage } from '@/features/ai-pet/components/types'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'
export const maxDuration = 60

const MAX_MESSAGE_LENGTH = 8000
const MAX_HISTORY_MESSAGES = 100
const MAX_TOTAL_HISTORY_CHARS = 80_000
const MAX_TIMESTAMP_LENGTH = 64
const MAX_BODY_BYTES = 160 * 1024
/** 上游首包 / 建连超时（拿到响应头即清除，不截断正常的长流式回复） */
const CHAT_CONNECT_TIMEOUT_MS = 20_000

const ISO_8601_RE = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,9})?(?:Z|[+-]\d{2}:\d{2})$/
const SESSION_ID_RE = /^[a-zA-Z0-9_-]{8,128}$/

const JSON_HEADERS = {
  'Content-Type': 'application/json',
  'Cache-Control': 'no-store',
} as const

const SSE_HEADERS = {
  'Content-Type': 'text/event-stream; charset=utf-8',
  'Cache-Control': 'no-cache, no-store, no-transform',
  Connection: 'keep-alive',
  'X-Accel-Buffering': 'no',
} as const

function jsonError(error: string, status: number, extraHeaders?: Record<string, string>) {
  return new Response(JSON.stringify({ error }), {
    status,
    headers: { ...JSON_HEADERS, ...extraHeaders },
  })
}

function isValidIsoTimestamp(value: unknown): value is string {
  return (
    typeof value === 'string' &&
    value.length > 0 &&
    value.length <= MAX_TIMESTAMP_LENGTH &&
    ISO_8601_RE.test(value) &&
    Number.isFinite(Date.parse(value))
  )
}

export async function POST(req: NextRequest) {
  try {
    if (!verifySameOrigin(req, { requireExplicitOrigin: true })) {
      return jsonError('Forbidden', 403)
    }

    const contentLengthHeader = req.headers.get('content-length')
    if (contentLengthHeader) {
      const contentLength = Number(contentLengthHeader)
      if (Number.isFinite(contentLength) && contentLength > MAX_BODY_BYTES) {
        return jsonError('Payload too large', 413)
      }
    }

    const role = await getRole(req)

    // 访客对话限速（站主本人不受访客限速约束），防止匿名高频刷接口消耗 LLM 额度
    if (role !== 'owner') {
      const quota = consumeChatQuota(getClientKey(req))
      if (!quota.allowed) {
        return jsonError('请求过于频繁，请稍后再试', 429, {
          'Retry-After': String(quota.retryAfterSec),
        })
      }
    }

    const rawBody = await req.text()
    if (Buffer.byteLength(rawBody, 'utf8') > MAX_BODY_BYTES) {
      return jsonError('Payload too large', 413)
    }

    let parsed: unknown
    try {
      parsed = JSON.parse(rawBody)
    } catch {
      return jsonError('Invalid JSON payload', 400)
    }

    const parsedObj = parsed && typeof parsed === 'object' ? (parsed as Record<string, unknown>) : null
    const rawMessages = parsedObj?.messages

    if (!Array.isArray(rawMessages) || rawMessages.length === 0) {
      return jsonError('Messages are required', 400)
    }

    if (rawMessages.length > MAX_HISTORY_MESSAGES + 1) {
      return jsonError(`Too many messages (max ${MAX_HISTORY_MESSAGES + 1})`, 400)
    }

    // 校验可选 sessionId（前端按标签页持久化，透传给 my-web-agent 保持会话连续性）
    const rawSessionId = parsedObj?.sessionId ?? parsedObj?.session_id
    let cleanSessionId: string | undefined
    if (rawSessionId !== undefined && rawSessionId !== null && rawSessionId !== '') {
      if (typeof rawSessionId !== 'string' || !SESSION_ID_RE.test(rawSessionId)) {
        return jsonError('Invalid sessionId', 400)
      }
      cleanSessionId = rawSessionId
    }

    // 严格校验并清洗每条消息：仅接受 user / assistant，杜绝伪造 system 角色或超长注入载荷
    const cleanMessages: ChatMessage[] = []
    let totalChars = 0
    for (const item of rawMessages) {
      if (!item || typeof item !== 'object') {
        return jsonError('Invalid message item', 400)
      }
      const msgRole = (item as { role?: unknown }).role
      const content = (item as { content?: unknown }).content
      const timestamp = (item as { timestamp?: unknown }).timestamp

      if (msgRole !== 'user' && msgRole !== 'assistant') {
        return jsonError('Invalid message role', 400)
      }
      if (typeof content !== 'string') {
        return jsonError('Invalid message content', 400)
      }
      if (content.length > MAX_MESSAGE_LENGTH) {
        return jsonError(`Message exceeds ${MAX_MESSAGE_LENGTH} characters`, 400)
      }

      totalChars += content.length
      if (totalChars > MAX_TOTAL_HISTORY_CHARS + MAX_MESSAGE_LENGTH) {
        return jsonError('Conversation history exceeds maximum size', 400)
      }

      const sanitized: ChatMessage = { role: msgRole, content }
      if (timestamp !== undefined && timestamp !== null) {
        if (!isValidIsoTimestamp(timestamp)) {
          return jsonError('Invalid message timestamp', 400)
        }
        sanitized.timestamp = timestamp
      }
      cleanMessages.push(sanitized)
    }

    const lastUserIndex = cleanMessages.map(m => m.role).lastIndexOf('user')
    if (lastUserIndex === -1) {
      return jsonError('No user message found', 400)
    }

    const trimmedContent = cleanMessages[lastUserIndex].content.trim()
    if (!trimmedContent) {
      return jsonError('Message content cannot be empty', 400)
    }

    const history = cleanMessages.slice(0, lastUserIndex)

    const encoder = new TextEncoder()
    let upstreamReader: ReadableStreamDefaultReader<Uint8Array> | null = null
    let upstreamController: AbortController | null = null

    const stream = new ReadableStream<Uint8Array>({
      async start(controller) {
        const enqueueEvent = (payload: Record<string, string>) => {
          controller.enqueue(encoder.encode(`data: ${JSON.stringify(payload)}\n\n`))
        }

        const localController = new AbortController()
        upstreamController = localController
        let connectTimedOut = false

        const onClientAbort = () => localController.abort()
        if (req.signal.aborted) {
          localController.abort()
        } else {
          req.signal.addEventListener('abort', onClientAbort, { once: true })
        }

        const connectTimer = setTimeout(() => {
          connectTimedOut = true
          localController.abort()
        }, CHAT_CONNECT_TIMEOUT_MS)

        try {
          enqueueEvent({ status: 'retrieving' })

          let agentResponse: Response
          try {
            agentResponse = await fetchAgent('/chat', {
              method: 'POST',
              headers: {
                Accept: 'text/event-stream',
                'Accept-Encoding': 'identity',
              },
              body: JSON.stringify({
                message: trimmedContent,
                role,
                history,
                ...(cleanSessionId ? { session_id: cleanSessionId } : {}),
              }),
              signal: localController.signal,
            })
          } finally {
            clearTimeout(connectTimer)
          }

          if (!agentResponse.ok || !agentResponse.body) {
            throw new Error(`AI agent request failed: ${agentResponse.status}`)
          }

          upstreamReader = agentResponse.body.getReader()
          while (true) {
            const { done, value } = await upstreamReader.read()
            if (done) break
            if (value && value.byteLength > 0) {
              controller.enqueue(value)
            }
          }
          controller.close()
        } catch (error) {
          clearTimeout(connectTimer)
          if (req.signal.aborted && !connectTimedOut) {
            try {
              controller.close()
            } catch {
              // stream already closed
            }
            return
          }
          console.error('Chat API stream error:', error)
          try {
            enqueueEvent({
              error: connectTimedOut ? '对话服务响应超时，请稍后重试' : '服务暂时不可用，请稍后重试',
            })
            controller.close()
          } catch {
            // controller already closed
          }
        } finally {
          req.signal.removeEventListener('abort', onClientAbort)
        }
      },
      async cancel() {
        upstreamController?.abort()
        try {
          await upstreamReader?.cancel()
        } catch {
          // ignore
        }
      },
    })

    return new Response(stream, { headers: SSE_HEADERS })
  } catch (error) {
    console.error('Chat API error:', error)
    return jsonError('服务暂时不可用，请稍后重试', 500)
  }
}
