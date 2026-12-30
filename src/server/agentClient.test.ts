import { describe, it, expect, vi, afterEach, beforeEach } from 'vitest'
import { AgentConfigError, fetchAgent } from './agentClient'

describe('fetchAgent', () => {
  beforeEach(() => {
    vi.stubEnv('AI_AGENT_URL', 'http://agent.test')
    vi.stubEnv('AI_AGENT_SERVICE_TOKEN', 'token-value')
  })

  afterEach(() => {
    vi.unstubAllEnvs()
    vi.unstubAllGlobals()
  })

  it('不传 timeoutMs 时不设置 signal（聊天流式接口保持原行为）', async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response('ok'))
    vi.stubGlobal('fetch', fetchMock)

    await fetchAgent('/chat', { method: 'POST', body: '{}' })

    const init = fetchMock.mock.calls[0][1] as RequestInit
    expect(init.signal).toBeUndefined()
    expect(init.redirect).toBe('manual')
  })

  it('传 timeoutMs 时带上 AbortSignal，超时后请求被中止', async () => {
    const fetchMock = vi.fn((_url: URL | string, init?: RequestInit) => {
      return new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener('abort', () => reject(new DOMException('aborted', 'TimeoutError')))
      })
    })
    vi.stubGlobal('fetch', fetchMock)

    const pending = fetchAgent('/admin/memories', { timeoutMs: 20 })
    await expect(pending).rejects.toMatchObject({ name: 'TimeoutError' })
    const init = fetchMock.mock.calls[0][1] as RequestInit
    expect(init.signal?.aborted).toBe(true)
  })

  it('请求头只带 Content-Type 和 X-Service-Token，并禁用缓存与自动重定向（M-03）', async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response('ok'))
    vi.stubGlobal('fetch', fetchMock)

    await fetchAgent('/admin/memories')

    const init = fetchMock.mock.calls[0][1] as RequestInit
    expect(init.headers).toEqual({
      'Content-Type': 'application/json',
      'X-Service-Token': 'token-value',
    })
    expect(init.cache).toBe('no-store')
    expect(init.redirect).toBe('manual')
  })

  it('M-03: 规范化尾斜杠并拒绝跨源 path 或内嵌凭据的 AI_AGENT_URL', async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response('ok'))
    vi.stubGlobal('fetch', fetchMock)

    vi.stubEnv('AI_AGENT_URL', 'http://agent.test/')
    await fetchAgent('/chat', { method: 'POST', body: '{}' })
    expect(String(fetchMock.mock.calls[0][0])).toBe('http://agent.test/chat')

    await expect(fetchAgent('//evil.example/steal')).rejects.toBeInstanceOf(AgentConfigError)
    await expect(fetchAgent('https://evil.example/steal')).rejects.toBeInstanceOf(AgentConfigError)

    vi.stubEnv('AI_AGENT_URL', 'http://user:pass@agent.test')
    await expect(fetchAgent('/chat')).rejects.toBeInstanceOf(AgentConfigError)
  })

  it('传外部 signal 时透传到 fetch', async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response('ok'))
    vi.stubGlobal('fetch', fetchMock)
    const ac = new AbortController()

    await fetchAgent('/chat', { method: 'POST', body: '{}', signal: ac.signal })

    const init = fetchMock.mock.calls[0][1] as RequestInit
    expect(init.signal).toBe(ac.signal)
  })

  it('传自定义 headers 时透传 SSE 请求头，同时保留 Content-Type 与 X-Service-Token 不被覆盖', async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response('ok'))
    vi.stubGlobal('fetch', fetchMock)

    await fetchAgent('/chat', {
      method: 'POST',
      body: '{}',
      headers: {
        Accept: 'text/event-stream',
        'Accept-Encoding': 'identity',
        'X-Service-Token': 'spoofed',
      },
    })

    const init = fetchMock.mock.calls[0][1] as RequestInit
    expect(init.headers).toEqual({
      Accept: 'text/event-stream',
      'Accept-Encoding': 'identity',
      'Content-Type': 'application/json',
      'X-Service-Token': 'token-value',
    })
    expect(init.redirect).toBe('manual')
  })
})
