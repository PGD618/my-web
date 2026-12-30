'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import { AnimatePresence, motion } from 'framer-motion'
import { FiArrowDown, FiArrowUpRight, FiPlus } from 'react-icons/fi'
import { useOwnerSession } from '@/shared/auth/OwnerSessionProvider'
import { EASE_OUT } from '@/shared/motion/motion'
import { SpotlightCard } from '@/shared/ui/SpotlightCard'
import { ChatInput } from './ChatInput'
import { MessageBubble } from './MessageBubble'
import { PERSONA, PROMPT_SUGGESTIONS } from './persona'
import { QingyanAvatar } from './QingyanAvatar'
import { useChatStream } from './useChatStream'

const SCROLL_BOTTOM_THRESHOLD = 96
const MAX_PREFILL_QUERY_LENGTH = 2000

/**
 * 清洗 URL `?q=` 预填参数：剥离控制字符、规范空白并限制长度。
 * 安全约束（防跨站链接触发站主态自动提交与记忆污染）：仅用于预填输入框，绝不自动发起 POST /api/chat。
 */
export function sanitizeInitialChatQuery(raw: string | null | undefined): string | null {
  if (!raw) return null
  const cleaned = raw.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, '').trim()
  if (!cleaned) return null
  return cleaned.slice(0, MAX_PREFILL_QUERY_LENGTH)
}

export function ChatPage() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const initialQuery = searchParams.get('q')

  const [input, setInput] = useState('')
  const [copiedIdx, setCopiedIdx] = useState<number | null>(null)
  const { isOwner } = useOwnerSession()
  const [showScrollBottom, setShowScrollBottom] = useState(false)

  const scrollRef = useRef<HTMLDivElement>(null)
  const stickToBottomRef = useRef(true)
  const consumedQueryRef = useRef<string | null>(null)

  const {
    messages,
    isLoading,
    streamStage,
    hydrated,
    send,
    stop,
    reset,
    regenerate,
  } = useChatStream()

  // 支持从首页 / 项目页 / 履历页经 /chat?q=... 带参直达：
  // 仅预填到输入框由用户主动确认发送，严禁自动调用 send()（防止外部链接绕过 SameSite=Strict / CSRF 触发站主态调用与记忆污染）。
  useEffect(() => {
    const prefill = sanitizeInitialChatQuery(initialQuery)
    if (!prefill) {
      consumedQueryRef.current = null
      return
    }
    if (!hydrated) return
    if (consumedQueryRef.current === prefill) return

    let cancelled = false
    const timer = window.setTimeout(() => {
      if (cancelled) return
      consumedQueryRef.current = prefill
      setInput(prefill)
      router.replace('/chat', { scroll: false })
    }, 0)

    return () => {
      cancelled = true
      window.clearTimeout(timer)
    }
  }, [hydrated, initialQuery, router])

  // 智能贴底滚动：流式输出期间自动跟随底部，若用户主动向上翻阅则尊重用户视线不抢滚动条
  useEffect(() => {
    const el = scrollRef.current
    if (!el || !stickToBottomRef.current) return
    el.scrollTop = el.scrollHeight
  }, [messages, streamStage])

  const handleScroll = () => {
    const el = scrollRef.current
    if (!el) return
    const distanceFromBottom = el.scrollHeight - el.scrollTop - el.clientHeight
    const nearBottom = distanceFromBottom <= SCROLL_BOTTOM_THRESHOLD
    stickToBottomRef.current = nearBottom
    setShowScrollBottom(!nearBottom && messages.length > 0)
  }

  const scrollToBottom = () => {
    const el = scrollRef.current
    if (!el) return
    stickToBottomRef.current = true
    setShowScrollBottom(false)
    el.scrollTo({ top: el.scrollHeight, behavior: 'smooth' })
  }

  const submit = (text: string) => {
    if (!text.trim() || isLoading) return
    stickToBottomRef.current = true
    send(text)
    setInput('')
  }

  const copyMessage = useCallback(async (idx: number, content: string) => {
    try {
      await navigator.clipboard.writeText(content)
      setCopiedIdx(idx)
      window.setTimeout(() => setCopiedIdx(prev => (prev === idx ? null : prev)), 1500)
    } catch {
      // clipboard unavailable
    }
  }, [])

  const isEmpty = messages.length === 0

  return (
    <div className="relative flex h-full flex-col overflow-hidden bg-zinc-950">
      {/* 极克制的顶部柔和微光与本地点阵，无廉价紫蓝厚雾 */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-72 bg-[radial-gradient(60%_100%_at_50%_0%,rgba(255,255,255,0.04),transparent_72%)]"
      />
      <div
        aria-hidden="true"
        className="studio-grid pointer-events-none absolute inset-0 opacity-35 [mask-image:radial-gradient(ellipse_at_top,black_18%,transparent_72%)]"
      />

      {/* ═══ 顶部工作台导航栏 ═══ */}
      <header className="relative z-20 flex h-14 shrink-0 items-center justify-between gap-4 border-b border-white/[0.06] bg-zinc-950/75 px-4 sm:px-6 backdrop-blur-xl">
        <div className="flex min-w-0 items-center gap-3">
          <QingyanAvatar size="sm" active />
          <div className="flex min-w-0 items-baseline gap-2">
            <h1 className="text-sm font-semibold tracking-tight text-zinc-100">
              {PERSONA.name}
            </h1>
            <span className="hidden sm:inline font-mono text-[10px] uppercase tracking-[0.22em] text-zinc-500">
              {PERSONA.latin}
            </span>
          </div>
          <span className="hidden md:inline-flex items-center rounded-full border border-white/[0.06] bg-white/[0.02] px-2.5 py-0.5 font-mono text-[10px] tracking-[0.12em] text-zinc-500">
            {PERSONA.tagline}
          </span>
        </div>

        <div className="flex items-center gap-2.5">
          {isOwner && (
            <span className="hidden sm:inline-flex items-center gap-1.5 rounded-full border border-emerald-500/20 bg-emerald-500/[0.07] px-2.5 py-1 font-mono text-[10px] tracking-[0.12em] text-emerald-300/90">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
              记忆同步
            </span>
          )}

          {!isEmpty && (
            <button
              type="button"
              onClick={reset}
              className="inline-flex items-center gap-1.5 rounded-full border border-white/[0.08] bg-white/[0.02] px-3 py-1.5 text-xs text-zinc-300 transition-colors hover:border-white/20 hover:bg-white/[0.06] hover:text-white"
            >
              <FiPlus className="h-3.5 w-3.5" />
              <span>新对话</span>
            </button>
          )}
        </div>
      </header>

      {/* ═══ 中央内容流（空状态 / 对话流） ═══ */}
      <div
        ref={scrollRef}
        onScroll={handleScroll}
        className="custom-scrollbar scroll-auto relative z-10 flex-1 overflow-y-auto"
      >
        {isEmpty ? (
          <div className="mx-auto flex min-h-full w-full max-w-3xl flex-col items-center justify-center px-5 sm:px-8 py-12">
            <motion.div
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.45, ease: EASE_OUT }}
              className="flex w-full flex-col items-center text-center"
            >
              <QingyanAvatar size="lg" />

              <p className="mt-7 font-mono text-[10px] uppercase tracking-[0.28em] text-zinc-500">
                QINGYAN · DIGITAL COMPANION
              </p>

              <h2 className="mt-3 overflow-hidden pb-1">
                <motion.span
                  initial={{ y: '105%', opacity: 0.01 }}
                  animate={{ y: '0%', opacity: 1 }}
                  transition={{ duration: 0.65, delay: 0.14, ease: EASE_OUT }}
                  className="block font-serif bg-linear-to-b from-white via-zinc-100 to-zinc-400 bg-clip-text text-2xl sm:text-[28px] font-semibold tracking-[0.02em] text-transparent"
                >
                  {PERSONA.greeting}
                </motion.span>
              </h2>

              <p className="mt-2.5 max-w-md text-sm font-light leading-relaxed text-zinc-400">
                {PERSONA.greetingSub}
              </p>

              {/* 2×2 精致聚光提问卡：随墨晕展开依次轻落 */}
              <div className="mt-10 grid w-full max-w-xl grid-cols-1 sm:grid-cols-2 gap-2.5 text-left">
                {PROMPT_SUGGESTIONS.map((item, idx) => (
                  <motion.button
                    key={item.prompt}
                    type="button"
                    initial={{ opacity: 0, scale: 0.96, y: 10 }}
                    animate={{ opacity: 1, scale: 1, y: 0 }}
                    transition={{
                      duration: 0.48,
                      delay: 0.18 + idx * 0.055,
                      ease: EASE_OUT,
                    }}
                    onClick={() => submit(item.prompt)}
                    className="group text-left focus:outline-none"
                  >
                    <SpotlightCard
                      glowColor="rgba(255, 255, 255, 0.06)"
                      className="h-full rounded-2xl border border-white/[0.07] bg-zinc-900/45 px-4 py-3.5 transition-all duration-300 group-hover:-translate-y-0.5 group-hover:border-white/15 group-hover:bg-zinc-900/75"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <span className="font-mono text-[10px] uppercase tracking-[0.2em] text-zinc-500">
                          {item.category}
                        </span>
                        <FiArrowUpRight className="h-3.5 w-3.5 shrink-0 text-zinc-600 transition-all group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-zinc-200" />
                      </div>
                      <p className="mt-2 text-[13px] font-light leading-relaxed text-zinc-300 transition-colors group-hover:text-white">
                        {item.prompt}
                      </p>
                    </SpotlightCard>
                  </motion.button>
                ))}
              </div>
            </motion.div>
          </div>
        ) : (
          <div
            role="log"
            aria-live="polite"
            aria-relevant="additions text"
            aria-label="对话记录"
            className="mx-auto w-full max-w-3xl space-y-8 px-4 sm:px-6 pt-8 pb-6"
          >
            {messages.map((msg, idx) => {
              const isLast = idx === messages.length - 1
              const isStreamingBubble = isLast && isLoading && msg.role === 'assistant'
              return (
                <MessageBubble
                  key={`${idx}-${msg.role}`}
                  message={msg}
                  index={idx}
                  isLast={isLast}
                  isStreaming={isStreamingBubble}
                  streamStage={isStreamingBubble ? streamStage : 'idle'}
                  isCopied={copiedIdx === idx}
                  onCopy={copyMessage}
                  onRegenerate={isLast && msg.role === 'assistant' ? regenerate : undefined}
                />
              )
            })}
          </div>
        )}
      </div>

      {/* 向上翻阅历史时浮现的轻量回底按钮 */}
      <AnimatePresence>
        {showScrollBottom && (
          <motion.div
            initial={{ opacity: 0, y: 10, scale: 0.94 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 8, scale: 0.94 }}
            transition={{ duration: 0.22, ease: EASE_OUT }}
            className="pointer-events-none absolute inset-x-0 bottom-28 z-30 flex justify-center"
          >
            <button
              type="button"
              onClick={scrollToBottom}
              aria-label="回到底部"
              className="pointer-events-auto inline-flex items-center gap-1.5 rounded-full border border-white/12 bg-zinc-900/90 px-3 py-1.5 text-xs text-zinc-300 shadow-xl backdrop-blur-md transition-all hover:border-white/25 hover:text-white"
            >
              <FiArrowDown className="h-3.5 w-3.5" />
              <span>回到底部</span>
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ═══ 底部浮动输入栏 ═══ */}
      <ChatInput
        value={input}
        onChange={setInput}
        onSend={() => submit(input)}
        onStop={stop}
        isLoading={isLoading}
        placeholder={`向${PERSONA.name}提问…`}
      />
    </div>
  )
}
