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
import { MailWidget } from '@/features/admin/components/MailWidget'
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
  { glow: string; iconTint: string; hoverText: string }
> = {
  emerald: {
    glow: 'rgba(129, 140, 248, 0.08)',
    iconTint: 'text-teal-300/85',
    hoverText: 'group-hover:text-zinc-200',
  },
  amber: {
    glow: 'rgba(129, 140, 248, 0.08)',
    iconTint: 'text-indigo-300/85',
    hoverText: 'group-hover:text-zinc-200',
  },
  blue: {
    glow: 'rgba(129, 140, 248, 0.08)',
    iconTint: 'text-indigo-300/90',
    hoverText: 'group-hover:text-zinc-200',
  },
  violet: {
    glow: 'rgba(129, 140, 248, 0.08)',
    iconTint: 'text-slate-300/90',
    hoverText: 'group-hover:text-zinc-200',
  },
}

function StatusPill({ status }: { status?: PrivateAppStatus }) {
  if (!status) {
    return (
      <span className="inline-flex items-center gap-1.5 text-[11px] text-zinc-500">
        <span className="h-1.5 w-1.5 rounded-full bg-zinc-600 animate-pulse" />
        检测中
      </span>
    )
  }
  if (status === 'online') {
    return (
      <span className="inline-flex items-center gap-1.5 text-[11px] text-teal-300/85">
        <span className="h-1.5 w-1.5 rounded-full bg-teal-400/85" />
        在线
      </span>
    )
  }
  if (status === 'offline') {
    return (
      <span className="inline-flex items-center gap-1.5 text-[11px] text-zinc-500">
        <span className="h-1.5 w-1.5 rounded-full bg-zinc-600" />
        离线
      </span>
    )
  }
  return (
    <span className="inline-flex items-center gap-1.5 text-[11px] text-zinc-600">
      <span className="h-1.5 w-1.5 rounded-full bg-zinc-700" />
      未配置
    </span>
  )
}

export function AdminDashboardClient({
  privateApps,
  memosConfigured = false,
  beecountConfigured = false,
  mailConfigured = false,
  mailAppUrl = null,
}: {
  privateApps: PrivateAppView[]
  memosConfigured?: boolean
  beecountConfigured?: boolean
  mailConfigured?: boolean
  mailAppUrl?: string | null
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

  const memosAppUrl = privateApps.find(app => app.id === 'memos')?.url ?? null

  return (
    <div className="custom-scrollbar relative h-full overflow-x-hidden overflow-y-auto bg-zinc-950 px-6 py-10 md:px-[5vw]">
      <PageGlow variant="admin" />
      <div className="studio-grid pointer-events-none fixed inset-0 opacity-40 z-0" />

      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: 0.2, ease: EASE_OUT }}
        className="relative z-10 mx-auto max-w-5xl space-y-10 pb-8"
      >
        {/* ═══ 顶部栏 ═══ */}
        <header className="flex items-center justify-between gap-4 border-b border-white/[0.06] pb-5">
          <div className="flex items-center gap-3.5">
            <div className="flex h-10 w-10 items-center justify-center rounded-2xl border border-white/[0.08] bg-white/[0.03] text-zinc-300">
              <FiLock className="h-4 w-4" />
            </div>
            <div>
              <h1 className="text-base font-semibold tracking-wide text-white">
                私人控制台
              </h1>
              <p className="mt-0.5 flex items-center gap-2 text-xs font-light text-zinc-500">
                <span className="h-1.5 w-1.5 rounded-full bg-teal-400/80" />
                <span>仅站主可见</span>
              </p>
            </div>
          </div>
          <LogoutButton />
        </header>

        <ErrorBanner message={error} />

        {/* ═══ 实时个人中枢（Memos 速记 + BeeCount 账务雷达，等高双栏） ═══ */}
        <section className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-xs font-medium tracking-wide text-zinc-400">
              日常中枢
            </h2>
            <span className="inline-flex items-center gap-1.5 text-[11px] text-zinc-500">
              <span className="h-1.5 w-1.5 rounded-full bg-teal-400/75" />
              服务端实时同步
            </span>
          </div>

          <div className="grid grid-cols-1 gap-5 lg:grid-cols-2 lg:items-stretch">
            <MemosWidget initialConfigured={memosConfigured} externalUrl={memosAppUrl} />
            <BeeCountWidget initialConfigured={beecountConfigured} />
          </div>

          <MailWidget initialConfigured={mailConfigured} externalUrl={mailAppUrl} />
        </section>

        {/* ═══ 青砚与记忆中枢 ═══ */}
        <section className="space-y-4">
          <h2 className="text-xs font-medium tracking-wide text-zinc-400">
            青砚与记忆
          </h2>

          <div className="grid gap-5 md:grid-cols-2 md:items-stretch">
            <AgentControlCard fallbackMemoryCount={memoryCount} />

            <Link href="/admin/memories" className="group block h-full">
              <SpotlightCard
                glowColor="rgba(129, 140, 248, 0.08)"
                className="h-full min-h-[248px] rounded-[28px] border border-white/[0.07] bg-zinc-900/45 p-6 backdrop-blur-md transition-colors duration-300 hover:border-white/15 hover:bg-zinc-900/65"
              >
                <div className="flex h-full flex-col justify-between">
                  <div>
                    <div className="mb-5 flex items-center justify-between">
                      <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-white/[0.08] bg-white/[0.03] text-indigo-300/90">
                        <FiDatabase className="h-4 w-4" />
                      </div>
                      {memoryCount !== undefined && (
                        <span className="rounded-full border border-white/[0.08] bg-white/[0.03] px-2.5 py-0.5 text-[11px] font-mono tabular-nums text-zinc-300">
                          {memoryCount} 条记忆
                        </span>
                      )}
                    </div>
                    <h3 className="text-base font-semibold tracking-wide text-white">
                      青砚记忆库
                    </h3>
                    <p className="mt-2.5 text-xs font-light leading-relaxed text-zinc-400">
                      查看「青砚眼中的你」、按日期归并浏览、手动删除与纠错反馈
                    </p>
                  </div>
                  <div className="mt-6 flex items-center justify-between border-t border-white/[0.06] pt-4 text-xs font-light text-zinc-400 transition-colors group-hover:text-indigo-300">
                    <span>进入记忆管理</span>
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
            <h2 className="text-xs font-medium tracking-wide text-zinc-400">
              私人应用
            </h2>
            <span className="text-[11px] text-zinc-600">
              共 {privateApps.length} 项服务
            </span>
          </div>

          <div className="grid gap-5 sm:grid-cols-2">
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
                    <div className="mb-4 flex items-center justify-between">
                      <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-white/[0.08] bg-white/[0.03] text-zinc-500">
                        <Icon className="h-4 w-4" />
                      </div>
                      <StatusPill status="unconfigured" />
                    </div>
                    <h3 className="text-sm font-semibold tracking-wide text-zinc-300">
                      {app.name}
                    </h3>
                    <p className="mt-2 text-xs font-light leading-relaxed text-zinc-500">
                      {app.description}
                    </p>
                    {app.envVar && (
                      <p className="mt-4 inline-block rounded-lg border border-white/[0.06] bg-zinc-950/60 px-2.5 py-1 text-[10px] font-mono text-zinc-500">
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
                    className="h-full rounded-[28px] border border-white/[0.07] bg-zinc-900/45 p-6 backdrop-blur-md transition-colors duration-300 hover:border-white/15 hover:bg-zinc-900/65"
                  >
                    <div className="flex h-full flex-col justify-between">
                      <div>
                        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                          <div
                            className={`flex h-9 w-9 items-center justify-center rounded-xl border border-white/[0.08] bg-white/[0.03] ${accent.iconTint}`}
                          >
                            <Icon className="h-4 w-4" />
                          </div>
                          <div className="flex flex-wrap items-center justify-end gap-2">
                            {probe?.version && (
                              <span className="inline-flex items-center gap-1 rounded-full border border-white/[0.08] bg-white/[0.03] px-2.5 py-0.5 font-mono text-[10px] text-zinc-300">
                                <FiTag className="h-2.5 w-2.5 text-zinc-500" />
                                {probe.version}
                              </span>
                            )}
                            {probe?.meta && (
                              <span className="rounded-full border border-white/[0.07] bg-white/[0.02] px-2 py-0.5 font-mono text-[10px] text-zinc-400">
                                {probe.meta}
                              </span>
                            )}
                            <StatusPill status={status} />
                          </div>
                        </div>
                        <h3 className="text-base font-semibold tracking-wide text-white">
                          {app.name}
                        </h3>
                        <p className="mt-2 text-xs font-light leading-relaxed text-zinc-400">
                          {app.description}
                        </p>
                      </div>

                      <div
                        className={`mt-5 flex items-center justify-between border-t border-white/[0.06] pt-3.5 text-xs font-light text-zinc-500 transition-colors ${accent.hoverText}`}
                      >
                        <span className="truncate font-mono text-[11px] opacity-75">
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
