'use client'

import { ReactNode } from 'react'
import Link from 'next/link'
import { motion } from 'framer-motion'
import { EASE_OUT } from '@/shared/motion/motion'
import { PageGlow } from '@/shared/ui/PageGlow'
import { FiArrowLeft } from 'react-icons/fi'
import type { IconType } from 'react-icons'
import { LogoutButton } from './LogoutButton'

interface AdminPageShellProps {
  icon: IconType
  title: string
  subtitle: string
  /** 顶栏右侧（退出按钮左侧）的扩展操作槽 */
  actions?: ReactNode
  children: ReactNode
}

/**
 * 后台二级页外壳：与 AdminDashboardClient 统一 studio-grid、max-w-4xl 与顶栏分隔线。
 */
export function AdminPageShell({ icon: Icon, title, subtitle, actions, children }: AdminPageShellProps) {
  return (
    <div className="custom-scrollbar relative h-full overflow-x-hidden overflow-y-auto bg-zinc-950 px-6 py-10 md:px-[5vw]">
      <PageGlow variant="admin" />
      <div className="studio-grid pointer-events-none fixed inset-0 z-0 opacity-40" />

      <motion.div
        initial={{ opacity: 0, y: 18 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.55, ease: EASE_OUT }}
        className="relative z-10 mx-auto max-w-4xl pb-12"
      >
        <header className="mb-8 flex flex-wrap items-center justify-between gap-4 border-b border-white/[0.06] pb-6">
          <div className="flex items-center gap-3">
            <Link
              href="/admin"
              aria-label="返回管理后台"
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl border border-white/[0.09] bg-white/[0.03] text-zinc-400 transition-colors hover:border-white/20 hover:bg-white/[0.07] hover:text-white"
            >
              <FiArrowLeft className="h-4 w-4" />
            </Link>
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl border border-blue-500/20 bg-blue-500/10 text-blue-400">
              <Icon className="h-4 w-4" />
            </div>
            <div>
              <h1 className="text-base font-semibold tracking-wide text-white">{title}</h1>
              <p className="text-[10px] font-mono uppercase tracking-[0.2em] text-zinc-500">
                {subtitle}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            {actions}
            <LogoutButton />
          </div>
        </header>

        {children}
      </motion.div>
    </div>
  )
}
