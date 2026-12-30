import { NextRequest } from 'next/server'
import { getRole } from '@/server/auth'
import { verifySameOrigin } from '@/server/csrf'
import { acquireChatStreamSlot, consumeChatQuota, getClientKey } from '@/server/rateLimit'
import { fetchAgent } from '@/server/agentClient'
import { PayloadTooLargeError, readBoundedText } from '@/server/requestBody'
import type { ChatMessage } from '@/features/ai-pet/components/types'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'
export const maxDuration = 60

const MAX_MESSAGE_LENGTH = 8000
const MAX_HISTORY_MESSAGES = 100
const MAX_TOTAL_HISTORY_CHARS = 80_000
const MAX_TIMESTAMP_LENGTH = 64
const MAX_BODY_BYTES = 160 * 1024
/** 上游首包 / 建连超时（拿到响应头即清除） */
const CHAT_CONNECT_TIMEOUT_MS = 20_000
/** 流式读取阶段相邻 chunk 最大空闲间隔（防止上游半挂占满连接） */
const CHAT_STREAM_IDLE_TIMEOUT_MS = 30_000
/** 单次对话流式总时长上限（兼容自托管 Node.js，不再仅依赖 Vercel maxDuration） */
const CHAT_STREAM_TOTAL_TIMEOUT_MS = 58_000
/** 单次 SSE 响应最大字节数（防止异常上游无限输出撑爆内存/带宽） */
const CHAT_MAX_STREAM_BYTES = 512 * 1024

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

    let rawBody: string
    try {
      rawBody = await readBoundedText(req, MAX_BODY_BYTES)
    } catch (error) {
      if (error instanceof PayloadTooLargeError) {
        return jsonError('Payload too large', 413)
      }
      return jsonError('Invalid request body', 400)
    }

    const role = await getRole(req)
    const clientKey = getClientKey(req)

    // 访客对话限速（站主本人不受访客限速约束），防止匿名高频刷接口消耗 LLM 额度
    if (role !== 'owner') {
      const quota = consumeChatQuota(clientKey)
      if (!quota.allowed) {
        return jsonError('请求过于频繁，请稍后再试', 429, {
          'Retry-After': String(quota.retryAfterSec),
        })
      }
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

    // 访客并发 SSE 流护栏（在入参校验通过后占用，避免非法 400 请求占用名额）
    let releaseStreamSlot = () => {}
    if (role !== 'owner') {
      const slot = acquireChatStreamSlot(clientKey)
      if (!slot.allowed) {
        return jsonError('当前并发对话过多，请等待上一条回复完成后重试', 429, {
          'Retry-After': '5',
        })
      }
      releaseStreamSlot = slot.release
    }

    const encoder = new TextEncoder()
    let upstreamReader: ReadableStreamDefaultReader<Uint8Array> | null = null
    let upstreamController: AbortController | null = null
    let connectTimer: ReturnType<typeof setTimeout> | null = null
    let idleTimer: ReturnType<typeof setTimeout> | null = null
    let totalTimer: ReturnType<typeof setTimeout> | null = null

    const clearAllTimers = () => {
      if (connectTimer !== null) {
        clearTimeout(connectTimer)
        connectTimer = null
      }
      if (idleTimer !== null) {
        clearTimeout(idleTimer)
        idleTimer = null
      }
      if (totalTimer !== null) {
        clearTimeout(totalTimer)
        totalTimer = null
      }
    }

    const stream = new ReadableStream<Uint8Array>({
      async start(controller) {
        const enqueueEvent = (payload: Record<string, string>) => {
          controller.enqueue(encoder.encode(`data: ${JSON.stringify(payload)}\n\n`))
        }

        const localController = new AbortController()
        upstreamController = localController
        let timedOut = false
        let exceededStreamBytes = false

        const triggerTimeout = () => {
          timedOut = true
          localController.abort()
          void upstreamReader?.cancel().catch(() => {})
        }

        const resetIdleTimer = () => {
          if (idleTimer !== null) {
            clearTimeout(idleTimer)
          }
          idleTimer = setTimeout(triggerTimeout, CHAT_STREAM_IDLE_TIMEOUT_MS)
        }

        const onClientAbort = () => {
          localController.abort()
          void upstreamReader?.cancel().catch(() => {})
        }
        if (req.signal.aborted) {
          localController.abort()
        } else {
          req.signal.addEventListener('abort', onClientAbort, { once: true })
        }

        totalTimer = setTimeout(triggerTimeout, CHAT_STREAM_TOTAL_TIMEOUT_MS)
        connectTimer = setTimeout(triggerTimeout, CHAT_CONNECT_TIMEOUT_MS)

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
            if (connectTimer !== null) {
              clearTimeout(connectTimer)
              connectTimer = null
            }
          }

          if (!agentResponse.ok || !agentResponse.body) {
            throw new Error(`AI agent request failed: ${agentResponse.status}`)
          }

          upstreamReader = agentResponse.body.getReader()
          let streamedBytes = 0
          resetIdleTimer()

          while (true) {
            const { done, value } = await upstreamReader.read()
            if (timedOut) {
              throw new Error('AI agent stream timed out')
            }
            if (done) break
            if (value && value.byteLength > 0) {
              resetIdleTimer()
              streamedBytes += value.byteLength
              if (streamedBytes > CHAT_MAX_STREAM_BYTES) {
                exceededStreamBytes = true
                localController.abort()
                await upstreamReader.cancel().catch(() => {})
                throw new Error('AI agent stream exceeded maximum byte limit')
              }
              controller.enqueue(value)
            }
          }
          if (timedOut) {
            throw new Error('AI agent stream timed out')
          }
          controller.close()
        } catch (error) {
          clearAllTimers()
          if (req.signal.aborted && !timedOut) {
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
              error: timedOut
                ? '对话服务响应超时，请稍后重试'
                : exceededStreamBytes
                  ? '回复内容超出长度上限，已中断输出'
                  : '服务暂时不可用，请稍后重试',
            })
            controller.close()
          } catch {
            // controller already closed
          }
        } finally {
          clearAllTimers()
          req.signal.removeEventListener('abort', onClientAbort)
          releaseStreamSlot()
        }
      },
      async cancel() {
        clearAllTimers()
        upstreamController?.abort()
        try {
          await upstreamReader?.cancel()
        } catch {
          // ignore
        }
        releaseStreamSlot()
      },
    })

    return new Response(stream, { headers: SSE_HEADERS })
  } catch (error) {
    console.error('Chat API error:', error)
    return jsonError('服务暂时不可用，请稍后重试', 500)
  }
}
