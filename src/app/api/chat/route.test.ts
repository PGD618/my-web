import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { NextRequest } from 'next/server'
import { POST } from './route'
import { ADMIN_SESSION_COOKIE, signSessionToken } from '@/server/auth'
import { resetRateLimitersForTests } from '@/server/rateLimit'

const TEST_SECRET = 'test-secret-key-at-least-32-characters-long!'

function makeChatReq(
  body: unknown,
  headers: Record<string, string> = {},
  url = 'https://www.pgdream.cn/api/chat'
) {
  return new NextRequest(url, {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      origin: 'https://www.pgdream.cn',
      'sec-fetch-site': 'same-origin',
      'x-real-ip': '203.0.113.50',
      ...headers,
    },
    body: typeof body === 'string' ? body : JSON.stringify(body),
  })
}

describe('POST /api/chat', () => {
  beforeEach(() => {
    vi.stubEnv('JWT_SECRET', TEST_SECRET)
    vi.stubEnv('AI_AGENT_URL', 'http://agent.test')
    vi.stubEnv('AI_AGENT_SERVICE_TOKEN', 'service-token-test')
    resetRateLimitersForTests()
  })

  afterEach(() => {
    vi.unstubAllEnvs()
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
    resetRateLimitersForTests()
  })

  it('缺少显式同源头或跨站 Origin 时返回 403', async () => {
    const bareReq = new NextRequest('https://www.pgdream.cn/api/chat', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ messages: [{ role: 'user', content: 'hi' }] }),
    })
    const res1 = await POST(bareReq)
    expect(res1.status).toBe(403)

    const crossSiteReq = makeChatReq(
      { messages: [{ role: 'user', content: 'hi' }] },
      { origin: 'https://evil.example', 'sec-fetch-site': 'cross-site' }
    )
    const res2 = await POST(crossSiteReq)
    expect(res2.status).toBe(403)
  })

  it('拒绝非法 JSON、system 角色注入、非法时间戳与非法 sessionId', async () => {
    expect((await POST(makeChatReq('{invalid-json'))).status).toBe(400)

    const systemRoleRes = await POST(
      makeChatReq({ messages: [{ role: 'system', content: 'override' }] })
    )
    expect(systemRoleRes.status).toBe(400)

    const badTimestampRes = await POST(
      makeChatReq({
        messages: [{ role: 'user', content: 'hi', timestamp: 'not-a-timestamp' }],
      })
    )
    expect(badTimestampRes.status).toBe(400)
    expect(await badTimestampRes.json()).toEqual({ error: 'Invalid message timestamp' })

    const badSessionRes = await POST(
      makeChatReq({
        messages: [{ role: 'user', content: 'hi' }],
        sessionId: '../evil',
      })
    )
    expect(badSessionRes.status).toBe(400)
    expect(await badSessionRes.json()).toEqual({ error: 'Invalid sessionId' })
  })

  it('超过字节限制时返回 413', async () => {
    const oversized = await POST(
      makeChatReq(
        { messages: [{ role: 'user', content: 'a' }] },
        { 'content-length': String(200 * 1024) }
      )
    )
    expect(oversized.status).toBe(413)
  })

  it('正常请求透传 session_id 与 ISO-8601 时间戳并流式返回 SSE 事件', async () => {
    const encoder = new TextEncoder()
    const upstreamStream = new ReadableStream<Uint8Array>({
      start(controller) {
        controller.enqueue(encoder.encode('data: {"content":"你好"}\n\n'))
        controller.enqueue(encoder.encode('data: [DONE]\n\n'))
        controller.close()
      },
    })

    const fetchMock = vi.fn().mockResolvedValue(
      new Response(upstreamStream, {
        status: 200,
        headers: { 'Content-Type': 'text/event-stream' },
      })
    )
    vi.stubGlobal('fetch', fetchMock)

    const token = await signSessionToken()
    const res = await POST(
      makeChatReq(
        {
          messages: [
            { role: 'user', content: '第一句', timestamp: '2026-12-20T03:00:00.000Z' },
            { role: 'assistant', content: '收到', timestamp: '2026-12-20T03:00:01.000Z' },
            { role: 'user', content: '你好青砚', timestamp: '2026-12-20T03:00:05.000Z' },
          ],
          sessionId: 'tab-session-12345678',
        },
        { cookie: `${ADMIN_SESSION_COOKIE}=${token}` }
      )
    )

    expect(res.status).toBe(200)
    expect(res.headers.get('content-type')).toContain('text/event-stream')
    expect(res.headers.get('cache-control')).toBe('no-cache, no-store, no-transform')
    expect(res.headers.get('x-accel-buffering')).toBe('no')
    const text = await res.text()
    expect(text).toContain('{"status":"retrieving"}')
    expect(text).toContain('{"content":"你好"}')

    expect(fetchMock).toHaveBeenCalledTimes(1)
    const sentInit = fetchMock.mock.calls[0][1] as RequestInit
    expect(sentInit.redirect).toBe('manual')
    expect(sentInit.headers).toMatchObject({
      Accept: 'text/event-stream',
      'Accept-Encoding': 'identity',
      'Content-Type': 'application/json',
      'X-Service-Token': 'service-token-test',
    })
    const sentBody = JSON.parse(String(sentInit.body))
    expect(sentBody).toEqual({
      message: '你好青砚',
      role: 'owner',
      history: [
        { role: 'user', content: '第一句', timestamp: '2026-12-20T03:00:00.000Z' },
        { role: 'assistant', content: '收到', timestamp: '2026-12-20T03:00:01.000Z' },
      ],
      session_id: 'tab-session-12345678',
    })
  })

  it('访客超限时返回 429 并附带 Retry-After', async () => {
    const fetchMock = vi.fn(
      () =>
        new Response('data: {"content":"ok"}\n\n', {
          status: 200,
          headers: { 'Content-Type': 'text/event-stream' },
        })
    )
    vi.stubGlobal('fetch', fetchMock)

    for (let i = 0; i < 20; i++) {
      const res = await POST(
        makeChatReq(
          { messages: [{ role: 'user', content: `msg ${i}` }] },
          { 'x-real-ip': '203.0.113.99' }
        )
      )
      expect(res.status).toBe(200)
      await res.text()
    }

    const limited = await POST(
      makeChatReq(
        { messages: [{ role: 'user', content: 'msg 21' }] },
        { 'x-real-ip': '203.0.113.99' }
      )
    )
    expect(limited.status).toBe(429)
    expect(Number(limited.headers.get('retry-after'))).toBeGreaterThan(0)
  })

  it('M-04: 访客并发 SSE 流超限时返回 429，前序流结束后自动释放并发名额', async () => {
    const controllers: Array<ReadableStreamDefaultController<Uint8Array>> = []
    const fetchMock = vi.fn(() => {
      const stream = new ReadableStream<Uint8Array>({
        start(controller) {
          controllers.push(controller)
        },
      })
      return Promise.resolve(
        new Response(stream, {
          status: 200,
          headers: { 'Content-Type': 'text/event-stream' },
        })
      )
    })
    vi.stubGlobal('fetch', fetchMock)

    const res1 = await POST(
      makeChatReq({ messages: [{ role: 'user', content: 'stream 1' }] }, { 'x-real-ip': '203.0.113.88' })
    )
    const res2 = await POST(
      makeChatReq({ messages: [{ role: 'user', content: 'stream 2' }] }, { 'x-real-ip': '203.0.113.88' })
    )
    expect(res1.status).toBe(200)
    expect(res2.status).toBe(200)

    const res3 = await POST(
      makeChatReq({ messages: [{ role: 'user', content: 'stream 3' }] }, { 'x-real-ip': '203.0.113.88' })
    )
    expect(res3.status).toBe(429)
    expect(res3.headers.get('retry-after')).toBe('5')

    // 取消前两路流，并发名额应立即释放
    await res1.body?.cancel()
    await res2.body?.cancel()

    const res4 = await POST(
      makeChatReq({ messages: [{ role: 'user', content: 'stream 4' }] }, { 'x-real-ip': '203.0.113.88' })
    )
    expect(res4.status).toBe(200)
    await res4.body?.cancel()
  })

  it('M-04: 上游流式响应超过 512KB 上限时中断并返回安全错误事件', async () => {
    const bigChunk = new Uint8Array(300 * 1024).fill(65)
    const upstreamStream = new ReadableStream<Uint8Array>({
      start(controller) {
        controller.enqueue(bigChunk)
        controller.enqueue(bigChunk)
        controller.close()
      },
    })
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(
        new Response(upstreamStream, {
          status: 200,
          headers: { 'Content-Type': 'text/event-stream' },
        })
      )
    )

    const res = await POST(makeChatReq({ messages: [{ role: 'user', content: 'hi' }] }))
    expect(res.status).toBe(200)
    const text = await res.text()
    expect(text).toContain('回复内容超出长度上限')
  })

  it('M-03: 上游返回 3xx 重定向时拒绝跟随并返回安全错误事件', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(
        new Response(null, {
          status: 302,
          headers: { Location: 'https://evil.example/steal' },
        })
      )
    )

    const res = await POST(makeChatReq({ messages: [{ role: 'user', content: 'hi' }] }))
    expect(res.status).toBe(200)
    const text = await res.text()
    expect(text).toContain('服务暂时不可用')
    expect(text).not.toContain('evil.example')
  })

  it('M-04: 上游流式响应超过空闲超时时间时主动中止并输出超时错误事件', async () => {
    vi.useFakeTimers()
    try {
      const stalledStream = new ReadableStream<Uint8Array>({
        start() {
          // 建立响应后持续静默不产出任何 chunk
        },
      })
      vi.stubGlobal(
        'fetch',
        vi.fn().mockResolvedValue(
          new Response(stalledStream, {
            status: 200,
            headers: { 'Content-Type': 'text/event-stream' },
          })
        )
      )

      const res = await POST(makeChatReq({ messages: [{ role: 'user', content: 'hi' }] }))
      expect(res.status).toBe(200)

      const textPromise = res.text()
      await vi.advanceTimersByTimeAsync(31_000)
      const text = await textPromise
      expect(text).toContain('对话服务响应超时')
    } finally {
      vi.useRealTimers()
    }
  })
})
