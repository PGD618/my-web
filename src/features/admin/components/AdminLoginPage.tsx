'use client'

import { useRef, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { AnimatePresence, motion, useAnimationControls } from 'framer-motion'
import { useOwnerSession } from '@/shared/auth/OwnerSessionProvider'
import {
  EASE_OUT,
  staggerContainer,
  fadeUpItem,
  maskRiseItem,
} from '@/shared/motion/motion'
import { PageGlow } from '@/shared/ui/PageGlow'
import { SpotlightCard } from '@/shared/ui/SpotlightCard'
import { ErrorBanner } from '@/features/admin/components/ErrorBanner'
import {
  FiLock,
  FiKey,
  FiArrowLeft,
  FiArrowRight,
  FiEye,
  FiEyeOff,
  FiShield,
  FiLoader,
} from 'react-icons/fi'

const containerVariants = staggerContainer({ stagger: 0.07, delay: 0.08 })
const itemVariants = fadeUpItem({ offset: 14, duration: 0.52 })
const titleMask = maskRiseItem({ delay: 0.1, duration: 0.65 })

function resolveLoginError(status: number): string {
  if (status === 401) return '口令不正确，请重新确认'
  if (status === 429) return '尝试过于频繁，请稍后再试'
  if (status === 403) return '请求来源校验未通过，请刷新页面后重试'
  return '验证服务暂不可用，请稍后重试'
}

export default function AdminLoginPage() {
  const router = useRouter()
  const { setIsOwner } = useOwnerSession()
  const inputRef = useRef<HTMLInputElement>(null)
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [error, setError] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const shakeControls = useAnimationControls()

  function triggerShake() {
    void shakeControls.start({
      x: [0, -6, 6, -4, 4, 0],
      transition: { duration: 0.36, ease: EASE_OUT },
    })
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!password || submitting) return

    setError('')
    setSubmitting(true)

    try {
      const res = await fetch('/api/admin/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password }),
      })

      if (!res.ok) {
        setError(resolveLoginError(res.status))
        triggerShake()
        inputRef.current?.focus()
        inputRef.current?.select()
        return
      }

      setIsOwner(true)
      router.push('/admin')
      router.refresh()
    } catch {
      setError('网络异常，登录失败，请重试')
      triggerShake()
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="custom-scrollbar relative flex h-full w-full items-center justify-center overflow-y-auto overflow-x-hidden bg-zinc-950 px-6 py-10">
      <PageGlow variant="admin" />
      <div
        aria-hidden="true"
        className="studio-grid pointer-events-none fixed inset-0 z-0 opacity-45 [mask-image:radial-gradient(ellipse_at_center,black_22%,transparent_75%)]"
      />

      <motion.div
        variants={containerVariants}
        initial="hidden"
        animate="show"
        className="relative z-10 w-full max-w-[420px] space-y-5"
      >
        {/* 顶部克制返回栏 */}
        <motion.div
          variants={itemVariants}
          className="flex items-center justify-between px-1"
        >
          <Link
            href="/"
            className="group inline-flex items-center gap-1.5 text-xs font-light tracking-wide text-zinc-500 transition-colors hover:text-zinc-200"
          >
            <FiArrowLeft className="h-3.5 w-3.5 transition-transform group-hover:-translate-x-0.5" />
            返回主站
          </Link>
          <span className="font-mono text-[10px] uppercase tracking-[0.24em] text-zinc-600">
            PGD Studio · Vault
          </span>
        </motion.div>

        {/* 主验钥卡片 */}
        <motion.div variants={itemVariants}>
          <motion.div animate={shakeControls}>
            <SpotlightCard
              glowColor="rgba(59, 130, 246, 0.1)"
              className="rounded-[32px] border border-white/[0.08] bg-zinc-900/50 p-7 sm:p-9 backdrop-blur-2xl shadow-2xl shadow-black/70"
            >
              <form onSubmit={handleSubmit} className="space-y-6">
                {/* 身份抬头 */}
                <div className="space-y-4">
                  <div className="inline-flex items-center gap-2 rounded-full border border-white/[0.08] bg-white/[0.03] px-3 py-1 text-[10px] font-mono uppercase tracking-[0.2em] text-zinc-400">
                    <FiLock className="h-3 w-3 text-zinc-400" />
                    Owner Access
                  </div>

                  <div className="space-y-2">
                    <h1 className="overflow-hidden pb-0.5 font-serif text-[26px] font-semibold tracking-[0.04em] text-white leading-tight">
                      <motion.span variants={titleMask} className="block">
                        私人控制台
                      </motion.span>
                    </h1>
                    <p className="text-xs sm:text-[13px] font-light leading-[1.75] tracking-wide text-zinc-400">
                      验证主理人口令后进入私有工作区与青砚记忆中枢。
                    </p>
                  </div>
                </div>

                <div className="h-px w-full bg-linear-to-r from-white/[0.08] via-white/[0.04] to-transparent" />

                {/* 口令输入区 */}
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between px-0.5">
                    <label
                      htmlFor="admin-passkey"
                      className="text-xs font-light tracking-wide text-zinc-400"
                    >
                      访问口令
                    </label>
                    <span className="font-mono text-[10px] uppercase tracking-[0.2em] text-zinc-600">
                      Passkey
                    </span>
                  </div>

                  <div className="group flex items-center gap-2.5 rounded-2xl border border-white/[0.09] bg-zinc-950/75 px-3.5 py-1.5 transition-all focus-within:border-white/25 focus-within:bg-zinc-950 focus-within:ring-1 focus-within:ring-white/[0.08]">
                    <FiKey className="h-4 w-4 shrink-0 text-zinc-600 transition-colors group-focus-within:text-zinc-300" />
                    <input
                      ref={inputRef}
                      id="admin-passkey"
                      type={showPassword ? 'text' : 'password'}
                      autoComplete="current-password"
                      autoFocus
                      value={password}
                      onChange={e => {
                        setPassword(e.target.value)
                        if (error) setError('')
                      }}
                      placeholder="输入主理人口令…"
                      className="flex-1 bg-transparent py-2 text-sm font-light tracking-wide text-white placeholder:text-zinc-600 focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(v => !v)}
                      aria-label={showPassword ? '隐藏口令' : '显示口令'}
                      tabIndex={-1}
                      className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl text-zinc-500 transition-colors hover:bg-white/[0.05] hover:text-zinc-200"
                    >
                      {showPassword ? (
                        <FiEyeOff className="h-3.5 w-3.5" />
                      ) : (
                        <FiEye className="h-3.5 w-3.5" />
                      )}
                    </button>
                  </div>
                </div>

                {/* 错误提示 */}
                <AnimatePresence initial={false}>
                  {error && (
                    <motion.div
                      initial={{ opacity: 0, y: -4 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -4 }}
                      transition={{ duration: 0.2, ease: EASE_OUT }}
                    >
                      <ErrorBanner message={error} className="mb-0" />
                    </motion.div>
                  )}
                </AnimatePresence>

                {/* 提交按钮：统一主站克制纯白高对比风格 */}
                <button
                  type="submit"
                  disabled={!password || submitting}
                  className="group flex w-full items-center justify-center gap-2 rounded-2xl bg-white px-5 py-3 text-sm font-medium tracking-wide text-zinc-950 transition-all hover:bg-zinc-200 active:scale-[0.99] disabled:cursor-not-allowed disabled:bg-white/[0.06] disabled:text-zinc-600"
                >
                  {submitting ? (
                    <>
                      <FiLoader className="h-4 w-4 animate-spin" />
                      <span>正在验钥…</span>
                    </>
                  ) : (
                    <>
                      <span>进入工作区</span>
                      <FiArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5 group-disabled:translate-x-0" />
                    </>
                  )}
                </button>
              </form>

              {/* 卡片底部元信息 */}
              <div className="mt-6 flex items-center justify-between border-t border-white/[0.06] pt-4 text-[10px] font-mono uppercase tracking-[0.16em] text-zinc-600">
                <span className="inline-flex items-center gap-1.5">
                  <FiShield className="h-3 w-3 text-zinc-500" />
                  HttpOnly · 7d Session
                </span>
                <span className="inline-flex items-center gap-1 text-zinc-600">
                  <kbd className="rounded-md border border-white/[0.08] bg-white/[0.03] px-1.5 py-0.5 font-mono text-[9px] text-zinc-500">
                    ⌘⇧K
                  </kbd>
                </span>
              </div>
            </SpotlightCard>
          </motion.div>
        </motion.div>
      </motion.div>
    </div>
  )
}
