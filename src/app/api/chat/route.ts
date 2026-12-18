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

const JSON_HEADERS = {
  'Content-Type': 'application/json',
  'Cache-Control': 'no-store',
} as const

const SSE_HEADERS = {
  'Content-Type': 'text/event-stream; charset=utf-8',
  'Cache-Control': 'no-cache, no-transform',
  Connection: 'keep-alive',
  'X-Accel-Buffering': 'no',
} as const

function jsonError(error: string, status: number, extraHeaders?: Record<string, string>) {
  return new Response(JSON.stringify({ error }), {
    status,
    headers: { ...JSON_HEADERS, ...extraHeaders },
  })
}

export async function POST(req: NextRequest) {
  try {
    if (!verifySameOrigin(req)) {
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

    const rawMessages =
      parsed && typeof parsed === 'object' && 'messages' in parsed
        ? (parsed as { messages?: unknown }).messages
        : undefined

    if (!Array.isArray(rawMessages) || rawMessages.length === 0) {
      return jsonError('Messages are required', 400)
    }

    if (rawMessages.length > MAX_HISTORY_MESSAGES + 1) {
      return jsonError(`Too many messages (max ${MAX_HISTORY_MESSAGES + 1})`, 400)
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
      if (typeof timestamp === 'string' && timestamp.length > 0 && timestamp.length <= MAX_TIMESTAMP_LENGTH) {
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

    const stream = new ReadableStream<Uint8Array>({
      async start(controller) {
        const enqueueEvent = (payload: Record<string, string>) => {
          controller.enqueue(encoder.encode(`data: ${JSON.stringify(payload)}\n\n`))
        }

        try {
          enqueueEvent({ status: 'retrieving' })

          const agentResponse = await fetchAgent('/chat', {
            method: 'POST',
            body: JSON.stringify({ message: trimmedContent, role, history }),
            signal: req.signal,
          })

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
          if (req.signal.aborted) {
            try {
              controller.close()
            } catch {
              // stream already closed
            }
            return
          }
          console.error('Chat API stream error:', error)
          try {
            enqueueEvent({ error: '服务暂时不可用，请稍后重试' })
            controller.close()
          } catch {
            // controller already closed
          }
        }
      },
      async cancel() {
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
