import { NextRequest } from 'next/server'
import { getRole } from '@/server/auth'
import { fetchAgent } from '@/server/agentClient'
import type { ChatRequest } from '@/features/ai-pet/components/types'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'
export const maxDuration = 60

const MAX_MESSAGE_LENGTH = 8000

const SSE_HEADERS = {
  'Content-Type': 'text/event-stream; charset=utf-8',
  'Cache-Control': 'no-cache, no-transform',
  Connection: 'keep-alive',
  'X-Accel-Buffering': 'no',
} as const

export async function POST(req: NextRequest) {
  try {
    const { messages } = (await req.json()) as ChatRequest

    if (!messages || messages.length === 0) {
      return new Response(
        JSON.stringify({ error: 'Messages are required' }),
        { status: 400, headers: { 'Content-Type': 'application/json' } }
      )
    }

    const lastUserIndex = messages.map(m => m.role).lastIndexOf('user')

    if (lastUserIndex === -1) {
      return new Response(
        JSON.stringify({ error: 'No user message found' }),
        { status: 400, headers: { 'Content-Type': 'application/json' } }
      )
    }

    const lastUserMessage = messages[lastUserIndex]
    const trimmedContent = lastUserMessage.content?.trim() ?? ''
    if (!trimmedContent) {
      return new Response(
        JSON.stringify({ error: 'Message content cannot be empty' }),
        { status: 400, headers: { 'Content-Type': 'application/json' } }
      )
    }
    if (trimmedContent.length > MAX_MESSAGE_LENGTH) {
      return new Response(
        JSON.stringify({ error: `Message exceeds ${MAX_MESSAGE_LENGTH} characters` }),
        { status: 400, headers: { 'Content-Type': 'application/json' } }
      )
    }

    // 最后一条 user 消息单独进 message 字段（检索 query 用它），之前的轮次
    // 原样转发给 agent 接到 LLM 调用的 messages 里，不再在这一层砍掉。
    const history = messages.slice(0, lastUserIndex)
    const role = await getRole(req)

    const encoder = new TextEncoder()
    let upstreamReader: ReadableStreamDefaultReader<Uint8Array> | null = null

    // 立刻返回 SSE ReadableStream 并发送首条 status 事件，确保 Vercel 边缘节点与浏览器
    // 在 <100ms 内拿到 HTTP 200 响应头，避免在后端 RAG 检索 + 模型思考期间长达十几秒的黑屏卡顿。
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
            throw new Error(
              `AI agent request failed: ${agentResponse.status} ${agentResponse.statusText}`
            )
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
          // 客户端主动取消（点击停止或切换页面）时静默收尾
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
            enqueueEvent({
              error: error instanceof Error ? error.message : 'Internal server error',
            })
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
    return new Response(
      JSON.stringify({
        error: error instanceof Error ? error.message : 'Internal server error',
      }),
      { status: 500, headers: { 'Content-Type': 'application/json' } }
    )
  }
}
