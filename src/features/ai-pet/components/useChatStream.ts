'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { getProjectById } from '@/data/projects'
import { sanitizeNavigationItems } from '@/data/siteRoutes'
import { PERSONA } from './persona'
import { createSSEParser, parseSSEEvents } from './parseSSE'
import {
  DRAIN_FALLBACK_TIMEOUT_MS,
  computeDrainStep,
  createTypewriterDrainState,
  resetTypewriterDrainState,
} from './typewriterDrain'
import type {
  ChatMessage as Message,
  SiteNavigationItem,
  ToolCallState,
  ToolCallStatus,
} from './types'

export type StreamStage = 'idle' | 'retrieving' | 'thinking' | 'streaming'

const STORAGE_KEY = 'qingyan:chat:v1'
const SESSION_ID_STORAGE_KEY = 'qingyan:session-id:v1'
const MAX_PERSISTED_MESSAGES = 40

const ISO_8601_RE = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,9})?(?:Z|[+-]\d{2}:\d{2})$/
const SESSION_ID_RE = /^[a-zA-Z0-9_-]{8,128}$/
const VALID_TOOL_STATES = new Set<ToolCallState>(['running', 'done', 'error'])

function sanitizeStoredToolCalls(raw: unknown): ToolCallStatus[] | undefined {
  if (!Array.isArray(raw)) return undefined
  const clean: ToolCallStatus[] = []
  for (const item of raw) {
    if (!item || typeof item !== 'object') continue
    const obj = item as Record<string, unknown>
    const name = typeof obj.name === 'string' ? obj.name.trim() : ''
    const source = typeof obj.source === 'string' ? obj.source.trim() : ''
    const label = typeof obj.label === 'string' ? obj.label.trim() : ''
    const state = typeof obj.state === 'string' ? (obj.state as ToolCallState) : null
    if (!name || !state || !VALID_TOOL_STATES.has(state)) continue
    clean.push({
      name,
      source,
      label: label || name,
      state: state === 'running' ? 'done' : state,
    })
  }
  return clean.length > 0 ? clean : undefined
}

class ChatStreamError extends Error {
  readonly userMessage: string

  constructor(userMessage: string, cause?: string) {
    super(cause ?? userMessage)
    this.name = 'ChatStreamError'
    this.userMessage = userMessage
  }
}

function createSessionId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID()
  }
  return `qy_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 12)}`
}

function loadOrCreateSessionId(): string {
  if (typeof window === 'undefined') return createSessionId()
  try {
    const existing = window.sessionStorage.getItem(SESSION_ID_STORAGE_KEY)
    if (existing && SESSION_ID_RE.test(existing)) {
      return existing
    }
    const created = createSessionId()
    window.sessionStorage.setItem(SESSION_ID_STORAGE_KEY, created)
    return created
  } catch {
    return createSessionId()
  }
}

function rotateSessionId(): string {
  const created = createSessionId()
  if (typeof window !== 'undefined') {
    try {
      window.sessionStorage.setItem(SESSION_ID_STORAGE_KEY, created)
    } catch {
      // sessionStorage unavailable
    }
  }
  return created
}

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
      .map(m => {
        const safeNavigations = sanitizeNavigationItems(m.navigations)
        return {
          role: m.role,
          content: m.content,
          timestamp:
            typeof m.timestamp === 'string' && ISO_8601_RE.test(m.timestamp)
              ? m.timestamp
              : undefined,
          projectIds: Array.isArray(m.projectIds)
            ? m.projectIds.filter(
                (id): id is string => typeof id === 'string' && Boolean(getProjectById(id))
              )
            : undefined,
          navigations: safeNavigations.length > 0 ? safeNavigations : undefined,
          toolCalls: sanitizeStoredToolCalls(m.toolCalls),
        }
      })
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

async function resolveHttpErrorMessage(response: Response): Promise<string> {
  let serverError: string | null = null
  try {
    const contentType = response.headers.get('content-type') ?? ''
    if (contentType.includes('application/json')) {
      const data = (await response.json()) as { error?: unknown }
      if (typeof data?.error === 'string' && data.error.trim()) {
        serverError = data.error.trim()
      }
    }
  } catch {
    // ignore malformed error payload
  }

  if (response.status === 429) {
    const retryAfterRaw = response.headers.get('retry-after')?.trim()
    const retryAfterSec = retryAfterRaw ? Number(retryAfterRaw) : NaN
    const base = serverError || '请求过于频繁，请稍后再试'
    if (Number.isFinite(retryAfterSec) && retryAfterSec > 0) {
      return `${base}（请约 ${Math.ceil(retryAfterSec)} 秒后重试）`
    }
    return base
  }

  if (response.status === 413) {
    return serverError && /[\u4e00-\u9fa5]/.test(serverError)
      ? serverError
      : '当前对话上下文过长，请精简消息或点击右上角「新对话」后再试。'
  }

  if (response.status === 403) {
    return serverError && /[\u4e00-\u9fa5]/.test(serverError)
      ? serverError
      : '请求来源校验未通过，请刷新页面后重试。'
  }

  if (response.status === 400) {
    if (serverError) {
      return /[\u4e00-\u9fa5]/.test(serverError)
        ? serverError
        : `请求内容无法处理（${serverError}），请检查后重试。`
    }
    return '请求内容格式有误，请检查后重试。'
  }

  return serverError || PERSONA.errorReply
}

/**
 * 面向独立 /chat 工作台的 SSE 对话 Hook：
 * - 发送瞬间即刻插入占位消息并进入 retrieving 阶段，消除首包前空白卡顿；
 * - 解析后端 status（retrieving / thinking）与 content / error 事件；
 * - 通过自适应 requestAnimationFrame + visibilitychange + 兜底定时器队列平滑吐字，
 *   后台标签页自动立即落盘，彻底杜绝 rAF 暂停导致的流式死锁；
 * - 支持按标签页持久化 sessionId、HTTP 429/400/413/403 精细报错、主动停止、重新生成与清空重开。
 */
export function useChatStream() {
  const [messages, setMessages] = useState<Message[]>([])
  const [isLoading, setIsLoading] = useState(false)
  const [streamStage, setStreamStage] = useState<StreamStage>('idle')
  const [hydrated, setHydrated] = useState(false)

  const messagesRef = useRef<Message[]>([])
  const isLoadingRef = useRef(false)
  const sessionIdRef = useRef<string | null>(null)
  const abortRef = useRef<AbortController | null>(null)
  const rafRef = useRef<number | null>(null)
  const fallbackTimerRef = useRef<number | null>(null)
  const pendingCharsRef = useRef<string[]>([])
  const drainStateRef = useRef(createTypewriterDrainState())
  const displayedTextRef = useRef('')
  const streamEndedRef = useRef(true)
  const drainResolveRef = useRef<(() => void) | null>(null)

  useEffect(() => {
    messagesRef.current = messages
    if (hydrated && !isLoading) {
      saveStoredMessages(messages)
    }
  }, [messages, hydrated, isLoading])

  // 客户端挂载后从 sessionStorage 恢复当前标签页会话与 sessionId（避免 SSR 水合不一致）
  useEffect(() => {
    let cancelled = false
    queueMicrotask(() => {
      if (cancelled) return
      sessionIdRef.current = loadOrCreateSessionId()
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

  const clearDrainTimers = useCallback(() => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current)
      rafRef.current = null
    }
    if (fallbackTimerRef.current !== null) {
      window.clearTimeout(fallbackTimerRef.current)
      fallbackTimerRef.current = null
    }
  }, [])

  const stopDrainLoop = useCallback(() => {
    clearDrainTimers()
    resetTypewriterDrainState(drainStateRef.current)
    if (drainResolveRef.current) {
      const resolve = drainResolveRef.current
      drainResolveRef.current = null
      resolve()
    }
  }, [clearDrainTimers])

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

  const updateAssistantNavigations = useCallback((navigations: SiteNavigationItem[]) => {
    const safeItems = sanitizeNavigationItems(navigations)
    if (safeItems.length === 0) return
    setMessages(prev => {
      if (prev.length === 0) return prev
      const next = [...prev]
      const last = next[next.length - 1]
      if (last.role !== 'assistant') return prev
      next[next.length - 1] = { ...last, navigations: safeItems }
      return next
    })
  }, [])

  const upsertAssistantToolCall = useCallback((tool: ToolCallStatus) => {
    setMessages(prev => {
      if (prev.length === 0) return prev
      const next = [...prev]
      const last = next[next.length - 1]
      if (last.role !== 'assistant') return prev

      const existing = last.toolCalls ? [...last.toolCalls] : []
      let targetIdx = -1

      if (tool.state === 'running') {
        for (let i = existing.length - 1; i >= 0; i--) {
          if (
            existing[i].name === tool.name &&
            existing[i].source === tool.source &&
            existing[i].state === 'running'
          ) {
            targetIdx = i
            break
          }
        }
      } else {
        // 状态从 running -> done / error 时原地更新对应的运行中条目
        for (let i = existing.length - 1; i >= 0; i--) {
          if (
            existing[i].name === tool.name &&
            existing[i].source === tool.source &&
            existing[i].state === 'running'
          ) {
            targetIdx = i
            break
          }
        }
        if (targetIdx === -1) {
          for (let i = existing.length - 1; i >= 0; i--) {
            if (existing[i].name === tool.name && existing[i].source === tool.source) {
              targetIdx = i
              break
            }
          }
        }
      }

      if (targetIdx !== -1) {
        existing[targetIdx] = {
          ...existing[targetIdx],
          label: tool.label || existing[targetIdx].label,
          state: tool.state,
        }
      } else {
        existing.push(tool)
      }

      next[next.length - 1] = { ...last, toolCalls: existing }
      return next
    })
  }, [])

  const flushPendingChars = useCallback(() => {
    resetTypewriterDrainState(drainStateRef.current)
    if (pendingCharsRef.current.length === 0) return
    const slice = pendingCharsRef.current.splice(0, pendingCharsRef.current.length).join('')
    displayedTextRef.current += slice
    setStreamStage('streaming')
    updateAssistantContent(displayedTextRef.current)
  }, [updateAssistantContent])

  const finishDrainIfDone = useCallback(() => {
    if (pendingCharsRef.current.length === 0 && streamEndedRef.current) {
      clearDrainTimers()
      resetTypewriterDrainState(drainStateRef.current)
      if (drainResolveRef.current) {
        const resolve = drainResolveRef.current
        drainResolveRef.current = null
        resolve()
      }
      return true
    }
    return false
  }, [clearDrainTimers])

  const startDrainLoop = useCallback(() => {
    // 标签页切到后台时浏览器会冻结 requestAnimationFrame：直接同步落盘并放行收尾，防止死锁
    if (typeof document !== 'undefined' && document.hidden) {
      clearDrainTimers()
      flushPendingChars()
      finishDrainIfDone()
      return
    }

    if (pendingCharsRef.current.length === 0) {
      finishDrainIfDone()
      return
    }

    if (rafRef.current !== null || fallbackTimerRef.current !== null) return

    const getNow = () =>
      typeof performance !== 'undefined' && typeof performance.now === 'function'
        ? performance.now()
        : Date.now()

    const drainOnce = (nowMs: number) => {
      const isHidden = typeof document !== 'undefined' && document.hidden
      const backlog = pendingCharsRef.current.length
      const step = computeDrainStep({
        backlog,
        nowMs,
        isHidden,
        streamEnded: streamEndedRef.current,
        state: drainStateRef.current,
      })

      if (step > 0) {
        const slice = pendingCharsRef.current.splice(0, step).join('')
        displayedTextRef.current += slice
        setStreamStage('streaming')
        updateAssistantContent(displayedTextRef.current)
      }
    }

    const scheduleNext = () => {
      if (typeof document !== 'undefined' && document.hidden) {
        clearDrainTimers()
        flushPendingChars()
        finishDrainIfDone()
        return
      }

      if (pendingCharsRef.current.length === 0) {
        resetTypewriterDrainState(drainStateRef.current)
        finishDrainIfDone()
        return
      }

      rafRef.current = requestAnimationFrame(tick)
      // 兜底定时器：后台切入时立即全量落盘；前台偶发掉帧或窗口被遮挡时仅按 dt 平滑推进，绝不瞬间炸屏
      fallbackTimerRef.current = window.setTimeout(() => {
        fallbackTimerRef.current = null
        if (rafRef.current !== null) {
          cancelAnimationFrame(rafRef.current)
          rafRef.current = null
        }
        drainOnce(getNow())
        if (!finishDrainIfDone() && pendingCharsRef.current.length > 0) {
          scheduleNext()
        }
      }, DRAIN_FALLBACK_TIMEOUT_MS)
    }

    const tick = (frameTime?: number) => {
      rafRef.current = null
      if (fallbackTimerRef.current !== null) {
        window.clearTimeout(fallbackTimerRef.current)
        fallbackTimerRef.current = null
      }

      drainOnce(typeof frameTime === 'number' && Number.isFinite(frameTime) ? frameTime : getNow())

      if (!finishDrainIfDone() && pendingCharsRef.current.length > 0) {
        scheduleNext()
      } else if (pendingCharsRef.current.length === 0) {
        resetTypewriterDrainState(drainStateRef.current)
      }
    }

    scheduleNext()
  }, [clearDrainTimers, finishDrainIfDone, flushPendingChars, updateAssistantContent])

  // 监听前后台切换：切后台瞬间立即刷空缓冲，回前台后按需恢复平滑吐字
  useEffect(() => {
    if (typeof document === 'undefined') return
    const handleVisibilityChange = () => {
      if (document.hidden) {
        clearDrainTimers()
        flushPendingChars()
        finishDrainIfDone()
      } else if (
        pendingCharsRef.current.length > 0 ||
        (isLoadingRef.current && !streamEndedRef.current)
      ) {
        startDrainLoop()
      }
    }
    document.addEventListener('visibilitychange', handleVisibilityChange)
    return () => document.removeEventListener('visibilitychange', handleVisibilityChange)
  }, [clearDrainTimers, finishDrainIfDone, flushPendingChars, startDrainLoop])

  // 页面卸载时清理动画帧、兜底定时器与未完成的 SSE 请求
  useEffect(() => {
    return () => {
      abortRef.current?.abort()
      clearDrainTimers()
      if (drainResolveRef.current) {
        const resolve = drainResolveRef.current
        drainResolveRef.current = null
        resolve()
      }
    }
  }, [clearDrainTimers])

  const runRequest = useCallback(
    async (text: string, priorMessages: Message[]) => {
      const trimmed = text.trim()
      if (!trimmed || isLoadingRef.current) return

      const sessionId = sessionIdRef.current ?? loadOrCreateSessionId()
      sessionIdRef.current = sessionId

      const now = new Date().toISOString()
      const userMessage: Message = { role: 'user', content: trimmed, timestamp: now }
      const placeholder: Message = { role: 'assistant', content: '', timestamp: now }

      const nextHistory = [...priorMessages, userMessage]
      const nextDisplay = [...nextHistory, placeholder]

      messagesRef.current = nextDisplay
      isLoadingRef.current = true
      pendingCharsRef.current = []
      resetTypewriterDrainState(drainStateRef.current)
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
          body: JSON.stringify({ messages: outboundMessages, sessionId }),
          signal: controller.signal,
        })

        if (!response.ok) {
          const friendlyError = await resolveHttpErrorMessage(response)
          throw new ChatStreamError(friendlyError, `Request failed (${response.status})`)
        }

        const reader = response.body?.getReader()
        if (!reader) {
          throw new ChatStreamError(PERSONA.errorReply, 'No response stream available')
        }

        const parser = createSSEParser()
        let streamError: string | null = null

        const handleData = (raw: string) => {
          const events = parseSSEEvents(raw)
          for (const event of events) {
            switch (event.type) {
              case 'error':
                streamError = event.error
                return
              case 'tool':
                upsertAssistantToolCall(event.tool)
                break
              case 'status':
                if (event.status === 'retrieving' && displayedTextRef.current.length === 0) {
                  setStreamStage('retrieving')
                } else if (event.status === 'thinking' && displayedTextRef.current.length === 0) {
                  setStreamStage('thinking')
                }
                break
              case 'content':
                pendingCharsRef.current.push(...Array.from(event.content))
                startDrainLoop()
                break
              case 'projects': {
                const validIds = event.projects.filter(id => Boolean(getProjectById(id)))
                if (validIds.length > 0) {
                  updateAssistantProjects(validIds.slice(0, 3))
                }
                break
              }
              case 'navigations': {
                const validItems = sanitizeNavigationItems(event.items)
                if (validItems.length > 0) {
                  updateAssistantNavigations(validItems)
                }
                break
              }
              case 'done':
                break
            }
          }
        }

        while (true) {
          const { done, value } = await reader.read()
          if (done) break
          parser.push(value).forEach(handleData)
          if (streamError) throw new ChatStreamError(streamError)
        }
        parser.flush().forEach(handleData)
        if (streamError) throw new ChatStreamError(streamError)

        streamEndedRef.current = true

        // 后台标签页直接落盘，前台标签页等待缓冲吐字平滑完成
        if (typeof document !== 'undefined' && document.hidden) {
          clearDrainTimers()
          flushPendingChars()
          finishDrainIfDone()
        } else if (
          pendingCharsRef.current.length > 0 ||
          rafRef.current !== null ||
          fallbackTimerRef.current !== null
        ) {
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

        if (controller.signal.aborted) {
          pendingCharsRef.current = []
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

        // 先把已收到的残余字符补齐，再在当前气泡内联标注错误，避免连续插入第二个 assistant 气泡
        flushPendingChars()
        pendingCharsRef.current = []

        const errorReply =
          error instanceof ChatStreamError ? error.userMessage : PERSONA.errorReply

        console.warn('Chat stream error:', error)
        setMessages(prev => {
          const last = prev[prev.length - 1]
          if (last?.role === 'assistant') {
            const existing = (displayedTextRef.current || last.content).trimEnd()
            const annotated = existing ? `${existing}\n\n> ${errorReply}` : errorReply
            return [...prev.slice(0, -1), { ...last, content: annotated }]
          }
          return [
            ...prev,
            { role: 'assistant', content: errorReply, timestamp: new Date().toISOString() },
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
    [
      clearDrainTimers,
      finishDrainIfDone,
      flushPendingChars,
      startDrainLoop,
      stopDrainLoop,
      updateAssistantContent,
      updateAssistantNavigations,
      updateAssistantProjects,
      upsertAssistantToolCall,
    ]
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
    sessionIdRef.current = rotateSessionId()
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
