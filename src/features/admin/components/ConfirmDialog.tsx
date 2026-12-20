'use client'

import { useRef } from 'react'
import * as DialogPrimitive from '@radix-ui/react-dialog'
import { FiAlertTriangle } from 'react-icons/fi'

interface ConfirmDialogProps {
  isOpen: boolean
  title: string
  message: string
  /** 可选的内容摘要预览，避免误删错误条目 */
  preview?: string | null
  cancelLabel?: string
  confirmLabel?: string
  isDangerous?: boolean
  isLoading?: boolean
  onConfirm: () => void
  onCancel: () => void
}

/**
 * 基于 Radix Dialog 的工作室暗色确认弹窗：默认聚焦「取消」，避免误触回车执行不可逆操作。
 */
export function ConfirmDialog({
  isOpen,
  title,
  message,
  preview,
  cancelLabel = '取消',
  confirmLabel = '确认',
  isDangerous = false,
  isLoading = false,
  onConfirm,
  onCancel,
}: ConfirmDialogProps) {
  const cancelButtonRef = useRef<HTMLButtonElement>(null)

  const confirmButtonColor = isDangerous
    ? 'bg-red-500/90 text-white hover:bg-red-500 active:scale-[0.98]'
    : 'bg-white text-zinc-950 hover:bg-zinc-200 active:scale-[0.98]'

  return (
    <DialogPrimitive.Root
      open={isOpen}
      onOpenChange={open => {
        if (!open && !isLoading) onCancel()
      }}
    >
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 px-4 backdrop-blur-md">
          <DialogPrimitive.Content
            className="w-full max-w-md rounded-[24px] border border-white/[0.1] bg-zinc-900/95 p-6 shadow-2xl shadow-black/80 backdrop-blur-2xl outline-none sm:p-7"
            onOpenAutoFocus={e => {
              e.preventDefault()
              cancelButtonRef.current?.focus()
            }}
            onEscapeKeyDown={e => {
              if (isLoading) e.preventDefault()
            }}
            onPointerDownOutside={e => {
              if (isLoading) e.preventDefault()
            }}
            onInteractOutside={e => {
              if (isLoading) e.preventDefault()
            }}
          >
            <div className="mb-4 flex items-center gap-3">
              {isDangerous && (
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-red-500/20 bg-red-500/10 text-red-400">
                  <FiAlertTriangle className="h-4 w-4" />
                </div>
              )}
              <DialogPrimitive.Title className="text-base font-semibold tracking-wide text-white">
                {title}
              </DialogPrimitive.Title>
            </div>

            <DialogPrimitive.Description className="text-sm font-light leading-relaxed text-zinc-400">
              {message}
            </DialogPrimitive.Description>

            {preview && (
              <blockquote className="mt-4 rounded-xl border border-white/[0.07] bg-zinc-950/70 px-3.5 py-2.5 text-xs font-light leading-relaxed text-zinc-300">
                <p className="line-clamp-3">{preview}</p>
              </blockquote>
            )}

            <div className="mt-6 flex items-center justify-end gap-2.5">
              <button
                type="button"
                ref={cancelButtonRef}
                onClick={onCancel}
                disabled={isLoading}
                className="rounded-xl border border-white/[0.1] bg-white/[0.04] px-4 py-2 text-xs font-medium text-zinc-300 transition-colors hover:border-white/20 hover:bg-white/[0.08] hover:text-white disabled:cursor-not-allowed disabled:opacity-50"
              >
                {cancelLabel}
              </button>
              <button
                type="button"
                onClick={onConfirm}
                disabled={isLoading}
                className={`rounded-xl px-4 py-2 text-xs font-medium transition-all disabled:cursor-not-allowed disabled:opacity-50 ${confirmButtonColor}`}
              >
                {isLoading ? '处理中…' : confirmLabel}
              </button>
            </div>
          </DialogPrimitive.Content>
        </DialogPrimitive.Overlay>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  )
}
