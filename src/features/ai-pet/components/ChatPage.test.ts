import { readFileSync } from 'node:fs'
import path from 'node:path'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'

const sendSpy = vi.fn()
const replaceSpy = vi.fn()

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), replace: replaceSpy }),
  useSearchParams: () => new URLSearchParams('q=external-untrusted-prompt'),
}))

vi.mock('@/shared/auth/OwnerSessionProvider', () => ({
  useOwnerSession: () => ({ isOwner: true, setIsOwner: vi.fn() }),
}))

vi.mock('./useChatStream', () => ({
  useChatStream: () => ({
    messages: [],
    isLoading: false,
    streamStage: 'idle',
    hydrated: true,
    send: sendSpy,
    stop: vi.fn(),
    reset: vi.fn(),
    regenerate: vi.fn(),
  }),
}))

import { ChatPage, sanitizeInitialChatQuery } from './ChatPage'

describe('ChatPage URL ?q= 安全防护（H-01）', () => {
  it('sanitizeInitialChatQuery 剥离控制字符、规范空白并限制最大预填长度', () => {
    expect(sanitizeInitialChatQuery(null)).toBeNull()
    expect(sanitizeInitialChatQuery('   ')).toBeNull()
    expect(sanitizeInitialChatQuery('  你好\u0000青砚\u0007  ')).toBe('你好青砚')
    expect(sanitizeInitialChatQuery('A'.repeat(2500))?.length).toBe(2000)
  })

  it('带 ?q= 渲染 ChatPage 时绝不自动调用 send()，且源码中 useEffect 仅预填 setInput', () => {
    sendSpy.mockClear()
    const html = renderToStaticMarkup(createElement(ChatPage))
    expect(html).toContain('青砚')
    expect(sendSpy).not.toHaveBeenCalled()

    const source = readFileSync(
      path.join(process.cwd(), 'src', 'features', 'ai-pet', 'components', 'ChatPage.tsx'),
      'utf8'
    )
    const effectMatch = source.match(/useEffect\(\(\)\s*=>\s*\{[\s\S]*?sanitizeInitialChatQuery[\s\S]*?\},\s*\[[^\]]*\]\)/)
    expect(effectMatch).not.toBeNull()
    const effectBody = effectMatch?.[0] ?? ''
    expect(effectBody).toContain('setInput(prefill)')
    expect(effectBody).not.toMatch(/\bsend\s*\(/)
  })
})
