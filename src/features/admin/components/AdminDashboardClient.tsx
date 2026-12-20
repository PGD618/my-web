'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { motion } from 'framer-motion'
import { useOwnerSession } from '@/shared/auth/OwnerSessionProvider'
import { EASE_OUT } from '@/shared/motion/motion'
import { PageGlow } from '@/shared/ui/PageGlow'
import { SpotlightCard } from '@/shared/ui/SpotlightCard'
import {
  FiDatabase,
  FiArrowRight,
  FiArrowUpRight,
  FiFeather,
  FiCreditCard,
  FiBox,
  FiLock,
  FiTag,
} from 'react-icons/fi'
import { LogoutButton } from '@/features/admin/components/LogoutButton'
import { ErrorBanner } from '@/features/admin/components/ErrorBanner'
import { MemosWidget } from '@/features/admin/components/MemosWidget'
import { BeeCountWidget } from '@/features/admin/components/BeeCountWidget'
import { AgentControlCard } from '@/features/admin/components/AgentControlCard'
import { fetchAdminJson } from '@/features/admin/hooks/useAdminResource'
import type {
  PrivateAppAccent,
  PrivateAppIcon,
  PrivateAppProbeResult,
  PrivateAppStatus,
  PrivateAppView,
} from '@/features/admin/types'

const ICON_MAP: Record<PrivateAppIcon, typeof FiBox> = {
  memo: FiFeather,
  finance: FiCreditCard,
  tool: FiBox,
}

const ACCENT_MAP: Record<
  PrivateAppAccent,
  { glow: string; iconBg: string; hoverText: string; versionPill: string }
> = {
  emerald: {
    glow: 'rgba(16, 185, 129, 0.12)',
    iconBg: 'border-emerald-500/20 bg-emerald-500/10 text-emerald-400',
    hoverText: 'group-hover:text-emerald-300',
    versionPill: 'border-emerald-400/20 bg-emerald-500/[0.08] text-emerald-300/90',
  },
  amber: {
    glow: 'rgba(245, 158, 11, 0.12)',
    iconBg: 'border-amber-500/20 bg-amber-500/10 text-amber-400',
    hoverText: 'group-hover:text-amber-300',
    versionPill: 'border-amber-400/20 bg-amber-500/[0.08] text-amber-300/90',
  },
  blue: {
    glow: 'rgba(59, 130, 246, 0.12)',
    iconBg: 'border-blue-500/20 bg-blue-500/10 text-blue-400',
    hoverText: 'group-hover:text-blue-300',
    versionPill: 'border-blue-400/20 bg-blue-500/[0.08] text-blue-300/90',
  },
  violet: {
    glow: 'rgba(139, 92, 246, 0.12)',
    iconBg: 'border-violet-500/20 bg-violet-500/10 text-violet-400',
    hoverText: 'group-hover:text-violet-300',
    versionPill: 'border-violet-400/20 bg-violet-500/[0.08] text-violet-300/90',
  },
}

function StatusPill({ status }: { status?: PrivateAppStatus }) {
  if (!status) {
    return (
      <span className="inline-flex items-center gap-1.5 text-[10px] font-mono uppercase tracking-[0.16em] text-zinc-600">
        <span className="h-1.5 w-1.5 rounded-full bg-zinc-700 animate-pulse" />
        Checking
      </span>
    )
  }
  if (status === 'online') {
    return (
      <span className="inline-flex items-center gap-1.5 text-[10px] font-mono uppercase tracking-[0.16em] text-emerald-400/90">
        <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.8)]" />
        Online
      </span>
    )
  }
  if (status === 'offline') {
    return (
      <span className="inline-flex items-center gap-1.5 text-[10px] font-mono uppercase tracking-[0.16em] text-zinc-500">
        <span className="h-1.5 w-1.5 rounded-full bg-zinc-600" />
        Offline
      </span>
    )
  }
  return (
    <span className="inline-flex items-center gap-1.5 text-[10px] font-mono uppercase tracking-[0.16em] text-zinc-600">
      <span className="h-1.5 w-1.5 rounded-full bg-zinc-800" />
      Unset
    </span>
  )
}

export function AdminDashboardClient({
  privateApps,
  memosConfigured = false,
  beecountConfigured = false,
}: {
  privateApps: PrivateAppView[]
  memosConfigured?: boolean
  beecountConfigured?: boolean
}) {
  const [memoryCount, setMemoryCount] = useState<number | undefined>(undefined)
  const [appProbes, setAppProbes] = useState<Record<string, PrivateAppProbeResult>>({})
  const [error, setError] = useState('')
  const router = useRouter()
  const { setIsOwner } = useOwnerSession()

  useEffect(() => {
    setIsOwner(true)
  }, [setIsOwner])

  useEffect(() => {
    const onAuthLost = () => setIsOwner(false)
    fetchAdminJson('/api/admin/memories', router, onAuthLost)
      .then(result => {
        if (result.kind === 'http') {
          setError(`记忆计数加载失败（${result.status}）`)
        } else if (result.kind === 'ok') {
          const data = result.json as { items?: unknown[] }
          setMemoryCount(data.items?.length ?? 0)
        }
      })
      .catch(() => setError('记忆计数加载失败'))

    fetchAdminJson('/api/admin/private-apps/status', router, onAuthLost)
      .then(result => {
        if (result.kind === 'ok') {
          const data = result.json as {
            statuses?: Record<string, PrivateAppStatus>
            details?: Record<string, PrivateAppProbeResult>
          }
          if (data.details) {
            setAppProbes(data.details)
          } else if (data.statuses) {
            setAppProbes(
              Object.fromEntries(
                Object.entries(data.statuses).map(([id, status]) => [id, { status }])
              )
            )
          }
        }
      })
      .catch(() => {
        // 状态探测失败不影响入口卡片使用
      })
  }, [router, setIsOwner])

  return (
    <div className="custom-scrollbar relative h-full overflow-x-hidden overflow-y-auto bg-zinc-950 px-6 py-10 md:px-[5vw]">
      <PageGlow variant="admin" />
      <div className="studio-grid pointer-events-none fixed inset-0 opacity-40 z-0" />

      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: 0.2, ease: EASE_OUT }}
        className="relative z-10 mx-auto max-w-5xl space-y-12"
      >
        {/* ═══ 顶部栏 ═══ */}
        <header className="flex items-center justify-between gap-4 border-b border-white/5 pb-6">
          <div className="flex items-center gap-3.5">
            <div className="flex h-10 w-10 items-center justify-center rounded-2xl border border-white/10 bg-white/5 text-zinc-300">
              <FiLock className="h-4 w-4" />
            </div>
            <div>
              <h1 className="text-base font-semibold tracking-wide text-white">
                Private Workspace
              </h1>
              <p className="text-[10px] font-mono uppercase tracking-[0.2em] text-zinc-500">
                Owner Console · Only Visible To You
              </p>
            </div>
          </div>
          <LogoutButton />
        </header>

        <ErrorBanner message={error} />

        {/* ═══ 实时个人中枢（Memos 速记 + BeeCount 账务雷达） ═══ */}
        <section className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-[11px] font-mono uppercase tracking-[0.24em] text-zinc-500">
              Command Center
            </h2>
            <span className="text-[10px] font-mono text-zinc-700">
              Live BFF · Server-authenticated
            </span>
          </div>

          <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
            <div className="lg:col-span-5">
              <MemosWidget initialConfigured={memosConfigured} />
            </div>
            <div className="lg:col-span-7">
              <BeeCountWidget initialConfigured={beecountConfigured} />
            </div>
          </div>
        </section>

        {/* ═══ 青砚与记忆中枢 ═══ */}
        <section className="space-y-4">
          <h2 className="text-[11px] font-mono uppercase tracking-[0.24em] text-zinc-500">
            Agent &amp; Memory
          </h2>

          <div className="grid gap-4 md:grid-cols-2">
            <AgentControlCard fallbackMemoryCount={memoryCount} />

            <Link href="/admin/memories" className="group block">
              <SpotlightCard
                glowColor="rgba(59, 130, 246, 0.12)"
                className="h-full min-h-[260px] rounded-[28px] border border-white/[0.07] bg-zinc-900/45 p-6 backdrop-blur-md transition-colors duration-300 hover:border-white/15 hover:bg-zinc-900/70"
              >
                <div className="flex h-full flex-col justify-between">
                  <div>
                    <div className="mb-5 flex items-center justify-between">
                      <div className="flex h-10 w-10 items-center justify-center rounded-2xl border border-blue-500/20 bg-blue-500/10 text-blue-400">
                        <FiDatabase className="h-4 w-4" />
                      </div>
                      {memoryCount !== undefined && (
                        <span className="rounded-full border border-blue-500/25 bg-blue-500/15 px-2.5 py-0.5 text-[11px] font-mono tabular-nums text-blue-300">
                          {memoryCount} 条记忆
                        </span>
                      )}
                    </div>
                    <h3 className="text-base font-semibold tracking-wide text-white">
                      青砚记忆库
                    </h3>
                    <p className="mt-0.5 text-[10px] font-mono uppercase tracking-[0.18em] text-zinc-500">
                      MemOS Memories
                    </p>
                    <p className="mt-3 text-xs font-light leading-relaxed text-zinc-400">
                      查看「青砚眼中的你」、归并浏览、手动删除与纠错反馈
                    </p>
                  </div>
                  <div className="mt-6 flex items-center gap-1 border-t border-white/5 pt-4 text-xs font-light text-zinc-500 transition-colors group-hover:text-blue-300">
                    进入管理
                    <FiArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
                  </div>
                </div>
              </SpotlightCard>
            </Link>
          </div>
        </section>

        {/* ═══ 私人应用入口（Memos / BeeCount / 扩展服务） ═══ */}
        <section className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-[11px] font-mono uppercase tracking-[0.24em] text-zinc-500">
              Private Apps
            </h2>
            <span className="text-[10px] font-mono text-zinc-700">
              Server-only · Zero public exposure
            </span>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            {privateApps.map(app => {
              const Icon = ICON_MAP[app.icon]
              const accent = ACCENT_MAP[app.accent]
              const probe = app.url ? appProbes[app.id] : { status: 'unconfigured' as const }
              const status = probe?.status

              if (!app.url) {
                return (
                  <div
                    key={app.id}
                    className="rounded-[28px] border border-dashed border-white/10 bg-zinc-900/25 p-6 backdrop-blur-md"
                  >
                    <div className="mb-5 flex items-center justify-between">
                      <div className="flex h-10 w-10 items-center justify-center rounded-2xl border border-white/10 bg-white/5 text-zinc-500">
                        <Icon className="h-4 w-4" />
                      </div>
                      <StatusPill status="unconfigured" />
                    </div>
                    <h3 className="text-sm font-semibold tracking-wide text-zinc-300">
                      {app.name}
                    </h3>
                    <p className="mt-0.5 text-[10px] font-mono uppercase tracking-[0.18em] text-zinc-600">
                      {app.subtitle}
                    </p>
                    <p className="mt-3 text-xs font-light leading-relaxed text-zinc-500">
                      {app.description}
                    </p>
                    {app.envVar && (
                      <p className="mt-4 inline-block rounded-lg border border-white/5 bg-zinc-950/70 px-2.5 py-1 text-[10px] font-mono text-zinc-500">
                        配置 {app.envVar} 后启用
                      </p>
                    )}
                  </div>
                )
              }

              return (
                <a
                  key={app.id}
                  href={app.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="group block"
                >
                  <SpotlightCard
                    glowColor={accent.glow}
                    className="h-full rounded-[28px] border border-white/[0.07] bg-zinc-900/45 p-6 backdrop-blur-md transition-colors duration-300 hover:border-white/15 hover:bg-zinc-900/70"
                  >
                    <div className="flex h-full flex-col justify-between">
                      <div>
                        <div className="mb-5 flex flex-wrap items-center justify-between gap-2">
                          <div
                            className={`flex h-10 w-10 items-center justify-center rounded-2xl border ${accent.iconBg}`}
                          >
                            <Icon className="h-4 w-4" />
                          </div>
                          <div className="flex flex-wrap items-center justify-end gap-2">
                            {probe?.version && (
                              <span
                                className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 font-mono text-[10px] tracking-wider ${accent.versionPill}`}
                              >
                                <FiTag className="h-2.5 w-2.5" />
                                {probe.version}
                              </span>
                            )}
                            {probe?.meta && (
                              <span className="rounded-full border border-white/[0.08] bg-white/[0.03] px-2 py-0.5 font-mono text-[10px] tracking-wider text-zinc-400">
                                {probe.meta}
                              </span>
                            )}
                            <StatusPill status={status} />
                          </div>
                        </div>
                        <h3 className="text-base font-semibold tracking-wide text-white">
                          {app.name}
                        </h3>
                        <p className="mt-0.5 text-[10px] font-mono uppercase tracking-[0.18em] text-zinc-500">
                          {app.subtitle}
                        </p>
                        <p className="mt-3 text-xs font-light leading-relaxed text-zinc-400">
                          {app.description}
                        </p>
                      </div>

                      <div
                        className={`mt-6 flex items-center justify-between border-t border-white/5 pt-4 text-xs font-light text-zinc-500 transition-colors ${accent.hoverText}`}
                      >
                        <span className="truncate font-mono text-[11px] opacity-70">
                          {app.url.replace(/^https?:\/\//, '')}
                        </span>
                        <span className="inline-flex shrink-0 items-center gap-1">
                          打开
                          <FiArrowUpRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                        </span>
                      </div>
                    </div>
                  </SpotlightCard>
                </a>
              )
            })}
          </div>
        </section>
      </motion.div>
    </div>
  )
}
