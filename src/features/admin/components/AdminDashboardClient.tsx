'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { motion } from 'framer-motion'
import { EASE_OUT } from '@/shared/motion/motion'
import { PageGlow } from '@/shared/ui/PageGlow'
import { FiDatabase, FiArrowRight } from 'react-icons/fi'
import { LogoutButton } from '@/features/admin/components/LogoutButton'
import { ErrorBanner } from '@/features/admin/components/ErrorBanner'
import { fetchAdminJson } from '@/features/admin/hooks/useAdminResource'

interface Entry {
  href: string
  icon: typeof FiDatabase
  title: string
  subtitle: string
  description?: string
  countEndpoint?: string
}

// 记忆模块已完全切到 MemOS，审核/冲突裁决/合并提案/自传都不存在了，只剩记忆浏览。
const ENTRIES: Entry[] = [
  {
    href: '/admin/memories',
    icon: FiDatabase,
    title: '记忆浏览',
    subtitle: 'MemOS Memories',
    description: '浏览、删除、纠错 MemOS 里存的记忆',
    countEndpoint: '/api/admin/memories',
  },
]

export function AdminDashboardClient() {
  const [counts, setCounts] = useState<Record<string, number>>({})
  const [error, setError] = useState('')
  const router = useRouter()

  useEffect(() => {
    // 多个计数接口并行请求，所以不用 useAdminResource（单 url），但 401/403 跳转和 res.ok 判断共用 fetchAdminJson
    ENTRIES.forEach(entry => {
      if (!entry.countEndpoint) return
      fetchAdminJson(entry.countEndpoint, router)
        .then(result => {
          if (result.kind === 'http') {
            setError(`部分计数加载失败（${result.status}）`)
          } else if (result.kind === 'ok') {
            const data = result.json as { items?: unknown[] }
            setCounts(prev => ({ ...prev, [entry.href]: data.items?.length ?? 0 }))
          }
        })
        .catch(() => setError('部分计数加载失败'))
    })
  }, [router])

  return (
    <div className="relative h-full overflow-hidden bg-zinc-950 px-6 py-10 md:px-[5vw]">
      <PageGlow variant="admin" />

      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.6, ease: EASE_OUT }}
        className="relative z-10 mx-auto max-w-3xl"
      >
        <div className="mb-8 flex items-center justify-between">
          <h1 className="text-sm font-bold tracking-wide text-white">管理后台</h1>
          <LogoutButton />
        </div>

        <ErrorBanner message={error} />

        <div className="grid gap-4 sm:grid-cols-3">
          {ENTRIES.map(entry => {
            const Icon = entry.icon
            const count = entry.countEndpoint ? counts[entry.href] : undefined
            return (
              <Link
                key={entry.href}
                href={entry.href}
                className="group rounded-[32px] border border-white/5 bg-zinc-900/60 p-6 backdrop-blur-xl shadow-2xl shadow-black/60 transition-colors hover:border-white/10"
              >
                <div className="mb-4 flex items-center justify-between">
                  <div className="flex h-10 w-10 items-center justify-center rounded-2xl border border-white/10 bg-white/5 text-zinc-400">
                    <Icon className="h-4 w-4" />
                  </div>
                  {count !== undefined && count > 0 && (
                    <span className="rounded-full bg-blue-600 px-2 py-0.5 text-[11px] font-bold text-white">
                      {count}
                    </span>
                  )}
                </div>
                <h2 className="text-sm font-bold tracking-wide text-white">{entry.title}</h2>
                <p className="mb-4 text-[10px] font-mono uppercase tracking-[0.18em] text-zinc-600">
                  {entry.subtitle}
                </p>
                {entry.description && (
                  <p className="-mt-2 mb-4 text-xs font-light tracking-wide text-zinc-500">{entry.description}</p>
                )}
                <div className="flex items-center gap-1 text-xs font-light tracking-wide text-zinc-500 transition-colors group-hover:text-blue-300">
                  查看
                  <FiArrowRight className="h-3 w-3" />
                </div>
              </Link>
            )
          })}
        </div>
      </motion.div>
    </div>
  )
}
