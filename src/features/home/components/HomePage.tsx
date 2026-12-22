'use client'

import { useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { motion } from 'framer-motion'
import { useOwnerSession } from '@/shared/auth/OwnerSessionProvider'
import {
  staggerContainer,
  fadeUpItem,
  scaleInItem,
  maskRiseItem,
} from '@/shared/motion/motion'
import { PageGlow } from '@/shared/ui/PageGlow'
import { SpotlightCard } from '@/shared/ui/SpotlightCard'
import { projects, type ProjectReleaseInfo } from '@/data/projects'
import { ProjectBadge, ProjectStatusDot } from '@/features/projects/components/ProjectBadge'
import {
  FiArrowRight,
  FiArrowUpRight,
  FiBriefcase,
  FiUser,
  FiMessageCircle,
  FiLayers,
} from 'react-icons/fi'
import { SiGithub, SiGmail } from 'react-icons/si'

const containerVariants = staggerContainer({ stagger: 0.06, delay: 0.1 })
const itemVariants = fadeUpItem({ offset: 14, duration: 0.55 })
const cardScaleVariants = scaleInItem({ scale: 0.96, y: 12, duration: 0.52 })
const headlineLine1 = maskRiseItem({ delay: 0.08, duration: 0.7 })
const headlineLine2 = maskRiseItem({ delay: 0.2, duration: 0.72 })

const QUICK_PROMPTS = [
  '最近在做什么项目？',
  '介绍一下这个主站和青砚的架构',
]

const secondaryNav = [
  {
    name: '履历时间线',
    en: 'Experience',
    desc: '实习经历、校园社区与成长轨迹',
    href: '/experience',
    icon: FiBriefcase,
  },
  {
    name: '关于我',
    en: 'About',
    desc: '个人简介、性格档案与联系方式',
    href: '/about',
    icon: FiUser,
  },
]

export default function HomePage({
  initialReleases,
}: {
  initialReleases?: Record<string, ProjectReleaseInfo>
}) {
  const router = useRouter()
  const { isOwner } = useOwnerSession()
  const footerClickTimesRef = useRef<number[]>([])
  const featuredWorks = projects.filter(p => p.homeFeatured).slice(0, 3)
  const hasInitialReleases = Boolean(initialReleases && Object.keys(initialReleases).length > 0)
  const [releases, setReleases] = useState<Record<string, ProjectReleaseInfo>>(
    initialReleases ?? {}
  )

  useEffect(() => {
    if (hasInitialReleases) return
    let cancelled = false
    fetch('/api/projects/releases', { cache: 'no-store' })
      .then(res => (res.ok ? res.json() : null))
      .then((data: { releases?: Record<string, ProjectReleaseInfo> } | null) => {
        if (!cancelled && data?.releases) {
          setReleases(data.releases)
        }
      })
      .catch(() => {
        // 静态兜底已覆盖
      })
    return () => {
      cancelled = true
    }
  }, [hasInitialReleases])

  const handleFooterMarkTap = () => {
    const now = Date.now()
    footerClickTimesRef.current = [...footerClickTimesRef.current, now].filter(
      t => now - t <= 1500
    )
    if (footerClickTimesRef.current.length >= 5) {
      footerClickTimesRef.current = []
      router.push(isOwner ? '/admin' : '/admin/login')
    }
  }

  return (
    <div className="relative h-full overflow-y-auto overflow-x-hidden bg-zinc-950 px-6 md:px-[5vw] py-[7vh] custom-scrollbar">
      <PageGlow variant="home" />
      <div
        aria-hidden="true"
        className="studio-grid pointer-events-none fixed inset-0 z-0 opacity-45 [mask-image:radial-gradient(ellipse_at_top,black_30%,transparent_80%)]"
      />

      <motion.div
        variants={containerVariants}
        initial="hidden"
        animate="show"
        className="relative z-10 mx-auto max-w-280 space-y-12"
      >
        {/* ═══ Row 1: Studio Hero + 青砚焦点卡 ═══ */}
        <section className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          {/* 主宣言卡（2 列） */}
          <motion.div variants={itemVariants} className="lg:col-span-2">
            <SpotlightCard className="h-full rounded-[36px] border border-white/[0.07] bg-zinc-900/40 p-8 sm:p-10 md:p-12 backdrop-blur-xl transition-colors duration-500 hover:border-white/12">
              <div className="flex h-full flex-col justify-between gap-10">
                <div className="space-y-7">
                  <div className="inline-flex items-center gap-2.5 rounded-full border border-white/[0.08] bg-white/[0.03] px-3.5 py-1.5 text-[10px] font-mono uppercase tracking-[0.22em] text-zinc-400">
                    <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.8)]" />
                    PGD618 · Full-Stack &amp; Forward Deployed AI
                  </div>

                  <h1 className="font-serif text-[clamp(2.2rem,4.1vw,3.5rem)] font-semibold tracking-[0.02em] leading-[1.24]">
                    <span className="block overflow-hidden pb-1">
                      <motion.span
                        variants={headlineLine1}
                        className="block bg-linear-to-b from-white via-zinc-100 to-zinc-400 bg-clip-text text-transparent"
                      >
                        以码作墨，
                      </motion.span>
                    </span>
                    <span className="block overflow-hidden pb-1">
                      <motion.span
                        variants={headlineLine2}
                        className="block text-zinc-500 font-medium"
                      >
                        营造一方数字器物
                      </motion.span>
                    </span>
                  </h1>

                  <p className="max-w-lg text-[15px] sm:text-base font-light leading-[1.85] tracking-wide text-zinc-400">
                    大三工程师，专注全栈工程、AI Agent 与具身智能 FDE（前线部署）实践。这里是我安放独立模块与开源作品的个人主站，也由常驻于此的执砚人「青砚」替我待客。
                  </p>
                </div>

                {/* 底部 CTA + 社交 */}
                <div className="flex flex-wrap items-center justify-between gap-5 pt-2">
                  <div className="flex flex-wrap items-center gap-3">
                    <Link
                      href="/chat"
                      className="group/cta relative inline-flex items-center gap-2 overflow-hidden rounded-full bg-white px-5 py-2.5 text-xs font-medium tracking-wide text-zinc-950 shadow-[0_0_24px_rgba(255,255,255,0.12)] transition-all hover:bg-zinc-100 active:scale-[0.98]"
                    >
                      <span
                        aria-hidden="true"
                        className="pointer-events-none absolute inset-y-0 -left-full w-1/2 -skew-x-12 bg-linear-to-r from-transparent via-black/[0.08] to-transparent transition-transform duration-700 ease-out group-hover/cta:translate-x-[340%]"
                      />
                      <FiMessageCircle className="relative z-10 h-3.5 w-3.5" />
                      <span className="relative z-10">与青砚对话</span>
                    </Link>
                    <Link
                      href="/projects"
                      className="inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-white/[0.03] px-5 py-2.5 text-xs font-light tracking-wide text-zinc-300 transition-all hover:border-white/20 hover:bg-white/[0.07] hover:text-white"
                    >
                      作品与模块
                      <FiArrowRight className="h-3.5 w-3.5" />
                    </Link>
                  </div>

                  <div className="flex items-center gap-4">
                    <a
                      href="https://github.com/PGD618"
                      target="_blank"
                      rel="noopener noreferrer"
                      aria-label="GitHub"
                      className="text-zinc-500 transition-colors hover:text-white"
                    >
                      <SiGithub className="h-5 w-5" />
                    </a>
                    <a
                      href="mailto:guojinbo618@gmail.com"
                      aria-label="Email"
                      className="text-zinc-500 transition-colors hover:text-white"
                    >
                      <SiGmail className="h-5 w-5" />
                    </a>
                    <span className="hidden sm:inline-block h-px w-8 bg-zinc-800" />
                    <span className="hidden sm:inline-block text-[10px] font-mono uppercase tracking-[0.2em] text-zinc-600">
                      pgdream.cn
                    </span>
                  </div>
                </div>
              </div>
            </SpotlightCard>
          </motion.div>

          {/* 右侧青砚焦点卡（克制深色微光，替代原高饱和大蓝块） */}
          <motion.div variants={itemVariants}>
            <SpotlightCard
              glowColor="rgba(59, 130, 246, 0.14)"
              className="h-full rounded-[36px] border border-white/[0.08] bg-linear-to-b from-zinc-900/70 to-zinc-950/90 p-8 backdrop-blur-xl transition-all duration-500 hover:border-blue-400/25"
            >
              <div className="flex h-full flex-col justify-between gap-8">
                <div className="space-y-5">
                  <div className="flex items-center justify-between">
                    <span className="inline-flex items-center gap-2 text-[10px] font-mono uppercase tracking-[0.2em] text-blue-300/90">
                      <span className="h-1.5 w-1.5 rounded-full bg-blue-400 animate-pulse" />
                      Live · AI Companion
                    </span>
                    <span className="text-[10px] font-mono text-zinc-600">MemOS + RAG</span>
                  </div>

                  <div>
                    <h2 className="text-2xl font-bold tracking-tight text-white">
                      青砚 <span className="text-sm font-mono font-normal text-zinc-500">Qingyan</span>
                    </h2>
                    <p className="mt-2.5 text-xs sm:text-[13px] font-light leading-[1.8] text-zinc-400">
                      搭载长期记忆与混合检索的个人知识管家。想快速了解我的经历、技术栈或项目思路，可以直接问它。
                    </p>
                  </div>

                  {/* 快捷提问胶囊：点一下直达 /chat 并自动发送 */}
                  <div className="space-y-2 pt-1">
                    {QUICK_PROMPTS.map(prompt => (
                      <Link
                        key={prompt}
                        href={`/chat?q=${encodeURIComponent(prompt)}`}
                        className="group/q flex w-full items-center justify-between gap-2 rounded-2xl border border-white/[0.06] bg-white/[0.02] px-3.5 py-2.5 text-left text-xs font-light text-zinc-300 transition-all hover:border-blue-400/30 hover:bg-blue-500/[0.08] hover:text-white"
                      >
                        <span className="truncate">{prompt}</span>
                        <FiArrowUpRight className="h-3.5 w-3.5 shrink-0 text-zinc-600 transition-all group-hover/q:text-blue-300 group-hover/q:translate-x-0.5 group-hover/q:-translate-y-0.5" />
                      </Link>
                    ))}
                  </div>
                </div>

                <Link
                  href="/chat"
                  className="group/btn flex items-center justify-between border-t border-white/[0.06] pt-4 text-xs font-mono uppercase tracking-[0.18em] text-zinc-400 transition-colors hover:text-white"
                >
                  <span>Start Conversation</span>
                  <FiArrowRight className="h-4 w-4 transition-transform group-hover/btn:translate-x-1" />
                </Link>
              </div>
            </SpotlightCard>
          </motion.div>
        </section>

        {/* ═══ Row 2: Selected Works & Modules ═══ */}
        <section className="space-y-5">
          <motion.div variants={itemVariants} className="flex items-center justify-between">
            <h2 className="flex items-center gap-2 text-[11px] font-mono uppercase tracking-[0.26em] text-zinc-500">
              <FiLayers className="h-3.5 w-3.5 text-zinc-600" />
              Selected Works &amp; Modules
            </h2>
            <Link
              href="/projects"
              className="group inline-flex items-center gap-1.5 text-xs font-mono text-zinc-500 transition-colors hover:text-white"
            >
              全部 {projects.length} 项
              <FiArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
            </Link>
          </motion.div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {featuredWorks.map(work => {
              const liveRelease = releases[work.id] ?? work.fallbackRelease
              return (
              <motion.div key={work.id} variants={cardScaleVariants}>
                <Link href={`/projects?id=${encodeURIComponent(work.id)}`} className="group block h-full">
                  <SpotlightCard
                    className="h-full rounded-[28px] border border-white/[0.06] bg-zinc-900/35 backdrop-blur-md transition-all duration-500 hover:-translate-y-0.5 hover:border-white/15 hover:bg-zinc-900/60"
                    topHairline={false}
                  >
                    <div className={`h-px w-full bg-linear-to-r ${work.gradient}`} />
                    <div className="flex h-full flex-col justify-between gap-5 p-6">
                      <div className="space-y-3.5">
                        <div className="flex items-center justify-between gap-2">
                          <ProjectBadge project={work} />
                          <ProjectStatusDot status={work.status} maintenance={work.maintenance} />
                        </div>
                        <div>
                          <div className="flex items-center gap-2">
                            <h3 className="text-base font-semibold tracking-tight text-white transition-colors group-hover:text-zinc-100">
                              {work.title}
                            </h3>
                            {liveRelease && (
                              <span className="rounded-full border border-amber-400/20 bg-amber-500/[0.08] px-2 py-0.5 font-mono text-[9px] text-amber-300/90">
                                {liveRelease.tagName}
                              </span>
                            )}
                          </div>
                          <p className="mt-1 text-[11px] font-mono text-zinc-500">{work.subtitle}</p>
                        </div>
                        <p className="line-clamp-2 text-xs font-light leading-relaxed text-zinc-400">
                          {work.description}
                        </p>
                        {liveRelease?.summary && (
                          <div className="flex items-center gap-2 rounded-xl border border-amber-400/15 bg-amber-500/[0.04] px-2.5 py-1.5 text-[11px] font-light text-zinc-400">
                            <span className="shrink-0 font-mono text-[10px] text-amber-300/90">
                              更新
                            </span>
                            <span className="min-w-0 flex-1 truncate">
                              {liveRelease.summary}
                            </span>
                          </div>
                        )}
                      </div>

                      <div className="flex items-center justify-between border-t border-white/[0.05] pt-3.5">
                        <div className="flex flex-wrap gap-1.5">
                          {work.tags.slice(0, 3).map(tag => (
                            <span
                              key={tag}
                              className="rounded-md bg-white/[0.03] px-2 py-0.5 text-[10px] font-mono text-zinc-500"
                            >
                              {tag}
                            </span>
                          ))}
                        </div>
                        <FiArrowUpRight className="h-4 w-4 shrink-0 text-zinc-600 transition-all group-hover:text-white group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                      </div>
                    </div>
                  </SpotlightCard>
                </Link>
              </motion.div>
              )
            })}
          </div>
        </section>

        {/* ═══ Row 3: Experience & About 对称双卡 ═══ */}
        <section className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {secondaryNav.map(card => {
            const Icon = card.icon
            return (
              <motion.div key={card.href} variants={itemVariants}>
                <Link href={card.href} className="group block">
                  <SpotlightCard className="rounded-[28px] border border-white/[0.06] bg-zinc-900/30 p-6 backdrop-blur-md transition-all duration-500 hover:-translate-y-0.5 hover:border-white/15 hover:bg-zinc-900/55">
                    <div className="flex items-center justify-between gap-4">
                      <div className="flex items-center gap-4">
                        <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border border-white/[0.08] bg-white/[0.03] text-zinc-400 transition-colors group-hover:text-white">
                          <Icon className="h-4 w-4" />
                        </div>
                        <div>
                          <div className="flex items-baseline gap-2">
                            <span className="text-base font-semibold tracking-tight text-white">
                              {card.name}
                            </span>
                            <span className="text-[10px] font-mono uppercase tracking-[0.18em] text-zinc-600">
                              {card.en}
                            </span>
                          </div>
                          <p className="mt-1 text-xs font-light text-zinc-500">{card.desc}</p>
                        </div>
                      </div>
                      <FiArrowRight className="h-4 w-4 shrink-0 text-zinc-600 transition-all group-hover:translate-x-1 group-hover:text-white" />
                    </div>
                  </SpotlightCard>
                </Link>
              </motion.div>
            )
          })}
        </section>

        {/* ═══ 极简页脚（移动端/桌面端均支持轻点 5 次标识进入私人控制台） ═══ */}
        <motion.footer
          variants={itemVariants}
          className="flex flex-wrap items-center justify-between gap-2 border-t border-white/[0.05] pt-6 text-[10px] font-mono uppercase tracking-[0.22em] text-zinc-700"
        >
          <button
            type="button"
            onClick={handleFooterMarkTap}
            className="text-left uppercase tracking-[0.22em] text-zinc-700 transition-colors hover:text-zinc-500"
          >
            PGD618.STUDIO · MAIN HUB
          </button>
          <span>NEXT.JS · FASTAPI · MEMOS</span>
        </motion.footer>
      </motion.div>
    </div>
  )
}
