'use client'

import { useState } from 'react'
import { PERSONA } from './persona'
import { createSSEParser } from './parseSSE'
import type { ChatMessage as Message } from './types'

/**
 * 对话状态 + 发送逻辑：POST /api/chat，按 SSE 增量解析，边收边更新最后一条 assistant 消息。
 * 发送后先插入一个空的占位气泡；出错时如果占位气泡还空着就复用它显示错误。
 */
export function useChatStream() {
  const [messages, setMessages] = useState<Message[]>([])
  const [isLoading, setIsLoading] = useState(false)

  const send = async (text: string) => {
    const trimmed = text.trim()
    if (!trimmed || isLoading) return

    const userMessage: Message = { role: 'user', content: trimmed, timestamp: new Date().toISOString() }
    setMessages(prev => [...prev, userMessage])
    setIsLoading(true)

    const history = [...messages, userMessage]

    let placeholderAdded = false

    try {
      const response = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ messages: history }),
      })

      if (!response.ok) throw new Error('Failed to get response')

      const reader = response.body?.getReader()
      if (!reader) throw new Error('No reader available')

      const parser = createSSEParser()
      let assistantMessage = ''

      setMessages(prev => [...prev, { role: 'assistant', content: '', timestamp: new Date().toISOString() }])
      placeholderAdded = true

      const handleData = (data: string) => {
        try {
          const parsed = JSON.parse(data)
          if (typeof parsed.content === 'string' && parsed.content) {
            assistantMessage += parsed.content
            setMessages(prev => {
              const next = [...prev]
              const lastMsg = next[next.length - 1]
              // 保留 timestamp 等已有字段，避免 agent 侧按时长判断会话护栏时因缺少 timestamp 被跳过
              next[next.length - 1] = {
                ...lastMsg,
                role: 'assistant',
                content: assistantMessage,
              }
              return next
            })
          }
        } catch (e) {
          console.error('Failed to parse SSE:', e)
        }
      }

      while (true) {
        const { done, value } = await reader.read()
        if (done) break
        parser.push(value).forEach(handleData)
      }
      parser.flush().forEach(handleData)
    } catch (error) {
      // 用 warn 不用 error：这个失败已经通过 UI（errorReply 气泡）呈现给用户了，
      // 不是未处理异常。Next.js dev 模式会把 console.error 弹成全局报错浮层，
      // 叠在对话框上面，看起来像布局错位，其实只是浮层叠加，不是真的样式问题。
      console.warn('Chat error:', error)
      setMessages(prev => {
        const last = prev[prev.length - 1]
        // 占位气泡还是空的就直接复用它显示错误；已经流出部分内容则保留，另起一个气泡
        if (placeholderAdded && last?.role === 'assistant' && !last.content) {
          return [...prev.slice(0, -1), { ...last, content: PERSONA.errorReply }]
        }
        return [...prev, { role: 'assistant', content: PERSONA.errorReply, timestamp: new Date().toISOString() }]
      })
    } finally {
      setIsLoading(false)
    }
  }

  return { messages, isLoading, send }
}
