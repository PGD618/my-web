'use client'

import { useEffect, useState } from 'react'
import { motion } from 'framer-motion'
import { FiCheck, FiCopy, FiRefreshCw } from 'react-icons/fi'
import { MarkdownContent } from './MarkdownContent'
import { PERSONA } from './persona'
import { QingyanAvatar } from './QingyanAvatar'
import type { StreamStage } from './useChatStream'
import type { ChatMessage as Message } from './types'

interface MessageBubbleProps {
  message: Message
  index: number
  isLast: boolean
  isStreaming: boolean
  streamStage: StreamStage
  copiedIdx: number | null
  onCopy: (idx: number, content: string) => void
  onRegenerate?: () => void
}

function ThinkingIndicator({ stage }: { stage: StreamStage }) {
  const [elapsed, setElapsed] = useState(0)

  useEffect(() => {
    const start = Date.now()
    const timer = window.setInterval(() => {
      setElapsed(Math.floor((Date.now() - start) / 1000))
    }, 1000)
    return () => window.clearInterval(timer)
  }, [])

  const label =
    stage === 'thinking' ? PERSONA.stages.thinking : PERSONA.stages.retrieving

  return (
    <div className="inline-flex items-center gap-2.5 py-1 text-xs text-zinc-400">
      <span className="flex items-center gap-1" aria-hidden="true">
        {[0, 1, 2].map(i => (
          <motion.span
            key={i}
            className="h-1 w-1 rounded-full bg-zinc-400"
            animate={{ opacity: [0.2, 1, 0.2], scale: [0.9, 1.15, 0.9] }}
            transition={{
              duration: 1.1,
              repeat: Infinity,
              delay: i * 0.18,
              ease: 'easeInOut',
            }}
          />
        ))}
      </span>
      <span className="font-light tracking-wide text-zinc-400">{label}</span>
      {elapsed >= 2 && (
        <span className="font-mono text-[10px] tabular-nums text-zinc-600">
          {elapsed}s
        </span>
      )}
    </div>
  )
}

export function MessageBubble({
  message,
  index,
  isLast,
  isStreaming,
  streamStage,
  copiedIdx,
  onCopy,
  onRegenerate,
}: MessageBubbleProps) {
  if (message.role === 'user') {
    return (
      <motion.div
        initial={{ opacity: 0, y: 6 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.18, ease: 'easeOut' }}
        className="flex justify-end"
      >
        <div className="max-w-[82%] sm:max-w-[74%] rounded-2xl rounded-tr-sm border border-white/[0.08] bg-zinc-800/75 px-4 py-3 text-[15px] leading-[1.7] tracking-[0.01em] text-zinc-100 shadow-[inset_0_1px_0_rgba(255,255,255,0.06)]">
          <p className="whitespace-pre-wrap wrap-break-words">{message.content}</p>
        </div>
      </motion.div>
    )
  }

  const waitingFirstChar = isStreaming && !message.content

  return (
    <motion.article
      initial={{ opacity: 0, y: 4 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.18, ease: 'easeOut' }}
      className="group flex items-start gap-3.5 sm:gap-4"
    >
      <div className="mt-0.5">
        <QingyanAvatar size="sm" active={isStreaming} />
      </div>

      <div className="min-w-0 flex-1 space-y-2">
        {/* 身份眉标 */}
        <div className="flex items-center gap-2">
          <span className="text-xs font-medium tracking-wide text-zinc-300">
            {PERSONA.name}
          </span>
          {isStreaming && (
            <span className="font-mono text-[10px] uppercase tracking-[0.16em] text-zinc-500">
              {streamStage === 'streaming'
                ? PERSONA.stages.streaming
                : streamStage === 'thinking'
                  ? PERSONA.stages.thinking
                  : PERSONA.stages.retrieving}
            </span>
          )}
        </div>

        {/* 主体内容：等待首字时展示阶段指示，流式期间逐字渲染 Markdown */}
        {waitingFirstChar ? (
          <ThinkingIndicator stage={streamStage} />
        ) : (
          <MarkdownContent content={message.content} isStreaming={isStreaming} />
        )}

        {/* 底部极简操作栏：完成后常显最后一条、历史条 hover 显现 */}
        {!isStreaming && message.content && (
          <div
            className={`flex items-center gap-3 pt-1 transition-opacity duration-200 ${
              isLast ? 'opacity-100' : 'opacity-0 group-hover:opacity-100 focus-within:opacity-100'
            }`}
          >
            <button
              type="button"
              onClick={() => onCopy(index, message.content)}
              aria-label="复制回答"
              className="inline-flex items-center gap-1.5 rounded-md px-1.5 py-1 text-[11px] text-zinc-500 transition-colors hover:bg-white/[0.04] hover:text-zinc-200"
            >
              {copiedIdx === index ? (
                <>
                  <FiCheck className="h-3 w-3 text-emerald-400" />
                  <span className="text-emerald-400">已复制</span>
                </>
              ) : (
                <>
                  <FiCopy className="h-3 w-3" />
                  <span>复制</span>
                </>
              )}
            </button>

            {isLast && onRegenerate && (
              <button
                type="button"
                onClick={onRegenerate}
                aria-label="重新生成"
                className="inline-flex items-center gap-1.5 rounded-md px-1.5 py-1 text-[11px] text-zinc-500 transition-colors hover:bg-white/[0.04] hover:text-zinc-200"
              >
                <FiRefreshCw className="h-3 w-3" />
                <span>重新生成</span>
              </button>
            )}
          </div>
        )}
      </div>
    </motion.article>
  )
}
