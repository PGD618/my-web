'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { getProjectById } from '@/data/projects'
import { PERSONA } from './persona'
import { createSSEParser } from './parseSSE'
import type { ChatMessage as Message } from './types'

export type StreamStage = 'idle' | 'retrieving' | 'thinking' | 'streaming'

const STORAGE_KEY = 'qingyan:chat:v1'
const MAX_PERSISTED_MESSAGES = 40

function loadStoredMessages(): Message[] {
  if (typeof window === 'undefined') return []
  try {
    const raw = window.sessionStorage.getItem(STORAGE_KEY)
    if (!raw) return []
    const parsed = JSON.parse(raw)
    if (!Array.isArray(parsed)) return []
    return parsed
      .filter(
        (m): m is Message =>
          Boolean(m) &&
          (m.role === 'user' || m.role === 'assistant') &&
          typeof m.content === 'string' &&
          m.content.length > 0
      )
      .map(m => ({
        role: m.role,
        content: m.content,
        timestamp: typeof m.timestamp === 'string' ? m.timestamp : undefined,
        projectIds: Array.isArray(m.projectIds)
          ? m.projectIds.filter((id): id is string => typeof id === 'string' && Boolean(getProjectById(id)))
          : undefined,
      }))
  } catch {
    return []
  }
}

function saveStoredMessages(messages: Message[]) {
  if (typeof window === 'undefined') return
  try {
    const clean = messages
      .filter(m => m.content.trim().length > 0)
      .slice(-MAX_PERSISTED_MESSAGES)
    if (clean.length === 0) {
      window.sessionStorage.removeItem(STORAGE_KEY)
    } else {
      window.sessionStorage.setItem(STORAGE_KEY, JSON.stringify(clean))
    }
  } catch {
    // sessionStorage unavailable or quota exceeded
  }
}

/**
 * 面向独立 /chat 工作台的 SSE 对话 Hook：
 * - 发送瞬间即刻插入占位消息并进入 retrieving 阶段，消除首包前空白卡顿；
 * - 解析后端 status（retrieving / thinking）与 content / error 事件；
 * - 通过自适应 requestAnimationFrame 缓冲队列平滑吐字，避免上游大块 chunk 突兀闪现；
 * - 支持主动停止生成（AbortController）、重新生成、清空重开与 sessionStorage 会话保留。
 */
export function useChatStream() {
  const [messages, setMessages] = useState<Message[]>([])
  const [isLoading, setIsLoading] = useState(false)
  const [streamStage, setStreamStage] = useState<StreamStage>('idle')
  const [hydrated, setHydrated] = useState(false)

  const messagesRef = useRef<Message[]>([])
  const isLoadingRef = useRef(false)
  const abortRef = useRef<AbortController | null>(null)
  const rafRef = useRef<number | null>(null)
  const pendingCharsRef = useRef<string[]>([])
  const displayedTextRef = useRef('')
  const streamEndedRef = useRef(true)
  const drainResolveRef = useRef<(() => void) | null>(null)

  useEffect(() => {
    messagesRef.current = messages
    if (hydrated && !isLoading) {
      saveStoredMessages(messages)
    }
  }, [messages, hydrated, isLoading])

  // 客户端挂载后从 sessionStorage 恢复当前标签页会话（避免 SSR 水合不一致）
  useEffect(() => {
    let cancelled = false
    queueMicrotask(() => {
      if (cancelled) return
      const restored = loadStoredMessages()
      if (restored.length > 0) {
        messagesRef.current = restored
        setMessages(restored)
      }
      setHydrated(true)
    })
    return () => {
      cancelled = true
    }
  }, [])

  const stopDrainLoop = useCallback(() => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current)
      rafRef.current = null
    }
    if (drainResolveRef.current) {
      drainResolveRef.current()
      drainResolveRef.current = null
    }
  }, [])

  const updateAssistantContent = useCallback((content: string) => {
    setMessages(prev => {
      if (prev.length === 0) return prev
      const next = [...prev]
      const last = next[next.length - 1]
      if (last.role !== 'assistant') return prev
      // 保留 timestamp，供 agent 侧 2 小时会话护栏判断
      next[next.length - 1] = { ...last, content }
      return next
    })
  }, [])

  const updateAssistantProjects = useCallback((projectIds: string[]) => {
    setMessages(prev => {
      if (prev.length === 0) return prev
      const next = [...prev]
      const last = next[next.length - 1]
      if (last.role !== 'assistant') return prev
      next[next.length - 1] = { ...last, projectIds }
      return next
    })
  }, [])

  const startDrainLoop = useCallback(() => {
    if (rafRef.current !== null) return

    const tick = () => {
      const backlog = pendingCharsRef.current.length
      if (backlog > 0) {
        // 后台标签页直接落盘，前台标签页按积压量自适应步长平滑渲染
        const step =
          typeof document !== 'undefined' && document.hidden
            ? backlog
            : backlog <= 6
              ? 1
              : backlog <= 28
                ? 2
                : Math.ceil(backlog / 10)

        const slice = pendingCharsRef.current.splice(0, step).join('')
        displayedTextRef.current += slice
        setStreamStage('streaming')
        updateAssistantContent(displayedTextRef.current)
      }

      if (pendingCharsRef.current.length > 0 || !streamEndedRef.current) {
        rafRef.current = requestAnimationFrame(tick)
      } else {
        rafRef.current = null
        if (drainResolveRef.current) {
          drainResolveRef.current()
          drainResolveRef.current = null
        }
      }
    }

    rafRef.current = requestAnimationFrame(tick)
  }, [updateAssistantContent])

  // 页面卸载时清理动画帧与未完成的 SSE 请求
  useEffect(() => {
    return () => {
      abortRef.current?.abort()
      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current)
      }
    }
  }, [])

  const runRequest = useCallback(
    async (text: string, priorMessages: Message[]) => {
      const trimmed = text.trim()
      if (!trimmed || isLoadingRef.current) return

      const now = new Date().toISOString()
      const userMessage: Message = { role: 'user', content: trimmed, timestamp: now }
      const placeholder: Message = { role: 'assistant', content: '', timestamp: now }

      const nextHistory = [...priorMessages, userMessage]
      const nextDisplay = [...nextHistory, placeholder]

      messagesRef.current = nextDisplay
      isLoadingRef.current = true
      pendingCharsRef.current = []
      displayedTextRef.current = ''
      streamEndedRef.current = false

      setMessages(nextDisplay)
      setIsLoading(true)
      setStreamStage('retrieving')

      const controller = new AbortController()
      abortRef.current = controller

      try {
        const outboundMessages = nextHistory.map(({ role, content, timestamp }) => ({
          role,
          content,
          ...(timestamp ? { timestamp } : {}),
        }))

        const response = await fetch('/api/chat', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ messages: outboundMessages }),
          signal: controller.signal,
        })

        if (!response.ok) {
          throw new Error(`Request failed (${response.status})`)
        }

        const reader = response.body?.getReader()
        if (!reader) {
          throw new Error('No response stream available')
        }

        const parser = createSSEParser()
        let streamError: string | null = null

        const handleData = (raw: string) => {
          try {
            const parsed = JSON.parse(raw) as {
              status?: string
              content?: string
              error?: string
              projects?: unknown
            }
            if (typeof parsed.error === 'string' && parsed.error) {
              streamError = parsed.error
              return
            }
            if (parsed.status === 'retrieving' && displayedTextRef.current.length === 0) {
              setStreamStage('retrieving')
            } else if (parsed.status === 'thinking' && displayedTextRef.current.length === 0) {
              setStreamStage('thinking')
            }
            if (typeof parsed.content === 'string' && parsed.content) {
              pendingCharsRef.current.push(...Array.from(parsed.content))
              startDrainLoop()
            }
            if (Array.isArray(parsed.projects)) {
              const validIds = parsed.projects.filter(
                (id): id is string => typeof id === 'string' && Boolean(getProjectById(id))
              )
              if (validIds.length > 0) {
                updateAssistantProjects(validIds.slice(0, 3))
              }
            }
          } catch (e) {
            console.warn('Failed to parse SSE payload:', e)
          }
        }

        while (true) {
          const { done, value } = await reader.read()
          if (done) break
          parser.push(value).forEach(handleData)
          if (streamError) throw new Error(streamError)
        }
        parser.flush().forEach(handleData)
        if (streamError) throw new Error(streamError)

        streamEndedRef.current = true

        // 等 rAF 队列把最后几十个字平滑吐完再收尾
        if (pendingCharsRef.current.length > 0 || rafRef.current !== null) {
          await new Promise<void>(resolve => {
            drainResolveRef.current = resolve
            startDrainLoop()
          })
        }

        // 如果服务端返回空流，给出温和兜底提示而不是留空白气泡
        if (!displayedTextRef.current.trim()) {
          updateAssistantContent(PERSONA.errorReply)
        }
      } catch (error) {
        streamEndedRef.current = true
        stopDrainLoop()
        pendingCharsRef.current = []

        if (controller.signal.aborted) {
          // 用户主动停止：若还没输出任何字就撤掉空占位，已输出部分完整保留
          if (!displayedTextRef.current.trim()) {
            setMessages(prev => {
              const last = prev[prev.length - 1]
              if (last?.role === 'assistant' && !last.content) {
                return prev.slice(0, -1)
              }
              return prev
            })
          }
          return
        }

        console.warn('Chat stream error:', error)
        setMessages(prev => {
          const last = prev[prev.length - 1]
          if (last?.role === 'assistant' && !last.content) {
            return [...prev.slice(0, -1), { ...last, content: PERSONA.errorReply }]
          }
          return [
            ...prev,
            { role: 'assistant', content: PERSONA.errorReply, timestamp: new Date().toISOString() },
          ]
        })
      } finally {
        if (abortRef.current === controller) {
          abortRef.current = null
        }
        isLoadingRef.current = false
        setIsLoading(false)
        setStreamStage('idle')
      }
    },
    [startDrainLoop, stopDrainLoop, updateAssistantContent, updateAssistantProjects]
  )

  const send = useCallback(
    (text: string) => {
      void runRequest(text, messagesRef.current)
    },
    [runRequest]
  )

  const stop = useCallback(() => {
    streamEndedRef.current = true
    pendingCharsRef.current = []
    stopDrainLoop()
    abortRef.current?.abort()
  }, [stopDrainLoop])

  const reset = useCallback(() => {
    streamEndedRef.current = true
    pendingCharsRef.current = []
    displayedTextRef.current = ''
    stopDrainLoop()
    abortRef.current?.abort()
    abortRef.current = null
    isLoadingRef.current = false
    messagesRef.current = []
    setIsLoading(false)
    setStreamStage('idle')
    setMessages([])
    saveStoredMessages([])
  }, [stopDrainLoop])

  const regenerate = useCallback(() => {
    if (isLoadingRef.current) return
    const current = messagesRef.current
    const lastUserIdx = current.map(m => m.role).lastIndexOf('user')
    if (lastUserIdx === -1) return
    const lastUserText = current[lastUserIdx].content
    const prior = current.slice(0, lastUserIdx)
    void runRequest(lastUserText, prior)
  }, [runRequest])

  return {
    messages,
    isLoading,
    streamStage,
    hydrated,
    send,
    stop,
    reset,
    regenerate,
  }
}
