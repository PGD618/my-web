'use client'

import { useEffect, useRef, useState } from 'react'
import { FiArrowUp, FiSquare } from 'react-icons/fi'

interface ChatInputProps {
  value: string
  onChange: (value: string) => void
  onSend: () => void
  onStop?: () => void
  isLoading: boolean
  placeholder: string
}

const MAX_TEXTAREA_HEIGHT = 148

export function ChatInput({
  value,
  onChange,
  onSend,
  onStop,
  isLoading,
  placeholder,
}: ChatInputProps) {
  const inputRef = useRef<HTMLTextAreaElement>(null)
  const [scrollable, setScrollable] = useState(false)

  useEffect(() => {
    inputRef.current?.focus()
  }, [])

  // 弹性增高：未超出最大高度前严格关闭纵向滚动条，彻底杜绝单行输入时出现丑陋原生滚动箭头
  useEffect(() => {
    const el = inputRef.current
    if (!el) return
    el.style.height = 'auto'
    const nextHeight = Math.min(el.scrollHeight, MAX_TEXTAREA_HEIGHT)
    el.style.height = `${nextHeight}px`
    setScrollable(el.scrollHeight > MAX_TEXTAREA_HEIGHT)
  }, [value])

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    // 中文输入法选词期间按 Enter 不触发发送
    if (e.nativeEvent.isComposing) return
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      if (!isLoading && value.trim()) {
        onSend()
      }
    }
  }

  return (
    <div className="relative z-20 shrink-0 bg-linear-to-t from-zinc-950 via-zinc-950/95 to-transparent px-4 sm:px-6 pt-3 pb-4 sm:pb-6">
      <div className="mx-auto w-full max-w-3xl">
        <div className="relative rounded-2xl border border-white/[0.09] bg-zinc-900/80 shadow-[0_12px_40px_-12px_rgba(0,0,0,0.75),inset_0_1px_0_rgba(255,255,255,0.06)] backdrop-blur-xl transition-all duration-200 focus-within:border-white/[0.2] focus-within:bg-zinc-900/95">
          <textarea
            ref={inputRef}
            value={value}
            onChange={e => onChange(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder={placeholder}
            rows={1}
            className={`block w-full resize-none bg-transparent px-4 pt-3.5 pb-2 text-[15px] leading-[1.6] font-light tracking-[0.01em] text-zinc-100 placeholder:text-zinc-500 focus:outline-none ${
              scrollable ? 'overflow-y-auto scrollbar-hide' : 'overflow-hidden'
            }`}
          />

          <div className="flex items-center justify-between gap-3 px-3.5 pb-2.5 pt-1">
            <span className="hidden sm:inline font-mono text-[10px] tracking-[0.14em] text-zinc-600 select-none">
              Enter 发送 · Shift + Enter 换行
            </span>
            <span className="sm:hidden font-mono text-[10px] tracking-[0.14em] text-zinc-600 select-none">
              Qingyan AI
            </span>

            {isLoading ? (
              <button
                type="button"
                onClick={onStop}
                aria-label="停止生成"
                className="inline-flex h-8 items-center gap-1.5 rounded-xl border border-white/12 bg-white/[0.08] px-3 text-xs font-medium text-zinc-200 transition-all hover:border-white/20 hover:bg-white/[0.14] active:scale-95"
              >
                <FiSquare className="h-3 w-3 fill-current" />
                <span>停止</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={onSend}
                disabled={!value.trim()}
                aria-label="发送消息"
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-white text-zinc-950 shadow-[0_2px_12px_rgba(255,255,255,0.14)] transition-all hover:bg-zinc-200 active:scale-95 disabled:bg-white/[0.06] disabled:text-zinc-600 disabled:shadow-none disabled:hover:bg-white/[0.06] disabled:active:scale-100"
              >
                <FiArrowUp className="h-4 w-4 stroke-[2.25]" />
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
