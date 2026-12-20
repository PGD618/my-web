'use client'

import { useState } from 'react'
import Link from 'next/link'
import { AnimatePresence, motion } from 'framer-motion'
import {
  EASE_OUT,
  staggerContainer,
  fadeUpItem,
  scaleInItem,
  maskRiseItem,
} from '@/shared/motion/motion'
import { PageGlow } from '@/shared/ui/PageGlow'
import { SpotlightCard } from '@/shared/ui/SpotlightCard'
import {
  FiUser,
  FiCode,
  FiCompass,
  FiTarget,
  FiSend,
  FiCopy,
  FiCheck,
  FiArrowRight,
  FiArrowUpRight,
  FiMessageCircle,
} from 'react-icons/fi'
import {
  FAN_YEARS_BASE_YEAR,
  tags,
  getProfileStats,
  getProfileHobbies,
  personality,
  goals,
  contacts,
} from '@/data/profile'

const containerVariants = staggerContainer({ stagger: 0.065, delay: 0.12 })
const itemVariants = fadeUpItem({ offset: 14, duration: 0.52 })
const statCardVariants = scaleInItem({ scale: 0.94, y: 10, duration: 0.48 })
const titleMask = maskRiseItem({ delay: 0.08, duration: 0.68 })

export default function AboutPage({
  currentYear = FAN_YEARS_BASE_YEAR,
}: {
  currentYear?: number
}) {
  const [copiedValue, setCopiedValue] = useState<string | null>(null)
  const stats = getProfileStats(currentYear)
  const hobbies = getProfileHobbies(currentYear)

  const handleCopy = async (value: string) => {
    try {
      await navigator.clipboard.writeText(value)
      setCopiedValue(value)
      window.setTimeout(() => {
        setCopiedValue(prev => (prev === value ? null : prev))
      }, 2000)
    } catch {
      // clipboard unavailable
    }
  }

  return (
    <div className="relative h-full overflow-y-auto overflow-x-hidden bg-zinc-950 custom-scrollbar">
      <PageGlow variant="about" />
      <div
        aria-hidden="true"
        className="studio-grid pointer-events-none fixed inset-0 z-0 opacity-40 [mask-image:radial-gradient(ellipse_at_top,black_30%,transparent_80%)]"
      />

      <motion.div
        variants={containerVariants}
        initial="hidden"
        animate="show"
        className="relative z-10 mx-auto max-w-260 px-6 md:px-[5vw] py-[8vh] space-y-14"
      >
        {/* ═══ Hero ═══ */}
        <motion.section variants={itemVariants} className="space-y-7">
          <div className="inline-flex items-center gap-2 rounded-full border border-white/[0.08] bg-white/[0.04] px-3 py-1 text-[10px] font-mono uppercase tracking-[0.2em] text-zinc-400">
            <FiUser className="text-blue-400" />
            About · 关于我
          </div>

          <div className="flex flex-col gap-6 md:flex-row md:items-end md:justify-between">
            <div className="space-y-3">
              <div className="flex flex-wrap items-baseline gap-3.5">
                <h1 className="overflow-hidden pb-1 font-serif text-4xl md:text-5xl font-semibold tracking-[0.03em] text-white leading-[1.16]">
                  <motion.span variants={titleMask} className="block">
                    郭金波
                  </motion.span>
                </h1>
                <span className="font-mono text-xs uppercase tracking-[0.22em] text-zinc-500">
                  PGD618
                </span>
              </div>
              <p className="max-w-xl text-sm sm:text-base font-light leading-[1.8] tracking-wide text-zinc-400">
                山西大学软件工程大三在读，专注全栈工程、AI Agent 应用与具身智能系统实践，也在代码之外认真体会日常。
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5 self-start md:self-auto">
              <Link
                href="/experience"
                className="inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-white/[0.03] px-4 py-2 text-xs font-light text-zinc-300 transition-all hover:border-white/20 hover:bg-white/[0.07] hover:text-white"
              >
                履历时间线
                <FiArrowRight className="h-3.5 w-3.5" />
              </Link>
              <Link
                href="/chat?q=%E7%AE%80%E5%8D%95%E4%BB%8B%E7%BB%8D%E4%B8%80%E4%B8%8B%E9%83%AD%E9%87%91%E6%B3%A2"
                className="inline-flex items-center gap-1.5 rounded-full bg-white px-4 py-2 text-xs font-medium text-zinc-950 transition-colors hover:bg-zinc-200"
              >
                <FiMessageCircle className="h-3.5 w-3.5" />
                问问青砚
              </Link>
            </div>
          </div>

          {/* 身份标签 */}
          <div className="flex flex-wrap gap-2">
            {tags.map(tag => (
              <span
                key={tag}
                className="rounded-full border border-white/[0.07] bg-white/[0.02] px-3 py-1 text-[11px] font-mono tracking-wide text-zinc-400"
              >
                {tag}
              </span>
            ))}
          </div>

          {/* 4 项轻量数字卡 */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3.5">
            {stats.map(s => (
              <motion.div key={s.label} variants={statCardVariants}>
                <SpotlightCard className="h-full rounded-[24px] border border-white/[0.06] bg-zinc-900/35 p-5 backdrop-blur-md transition-all duration-300 hover:-translate-y-0.5 hover:border-white/12">
                  <div className="text-xl sm:text-2xl font-semibold tracking-tight text-white tabular-nums">
                    {s.value}
                  </div>
                  <div className="mt-1.5 text-xs font-light text-zinc-300">{s.label}</div>
                  <div className="mt-1 text-[10px] font-mono tracking-wider text-zinc-600">
                    {s.note}
                  </div>
                </SpotlightCard>
              </motion.div>
            ))}
          </div>
        </motion.section>

        {/* ═══ 自述 ═══ */}
        <motion.section variants={itemVariants} className="space-y-4">
          <h2 className="flex items-center gap-2 text-[11px] font-mono uppercase tracking-[0.26em] text-zinc-500">
            <FiCode className="h-3.5 w-3.5 text-zinc-600" />
            Profile · 自述
          </h2>
          <SpotlightCard className="rounded-[32px] border border-white/[0.07] bg-zinc-900/40 p-7 sm:p-9 backdrop-blur-xl">
            <div className="space-y-4 text-sm sm:text-[15px] font-light leading-[1.9] text-zinc-400">
              <p>
                来自<strong className="font-medium text-zinc-200">山西大学</strong>软件工程专业，大三在读。起点普通，因而更笃信长期积累的分量——少些浮躁，沉下心多学多做，把每一行代码、每一处交互与工程边界踏实打磨好。
              </p>
              <p>
                过去一年先后在<strong className="font-medium text-zinc-200">语核科技</strong>与<strong className="font-medium text-zinc-200">万境千寻</strong>实习，从 AI Agent 全栈平台走到具身智能机器人产线交付；业余则持续打磨这座个人主站，以及替我守着此处的执砚人「青砚」。
              </p>
            </div>

            <blockquote className="relative mt-6 overflow-hidden rounded-2xl border border-white/[0.06] bg-white/[0.02] px-5 py-4 pl-6">
              <motion.span
                aria-hidden="true"
                initial={{ scaleY: 0 }}
                animate={{ scaleY: 1 }}
                transition={{ duration: 0.72, delay: 0.28, ease: EASE_OUT }}
                className="absolute inset-y-0 left-0 w-0.5 origin-top bg-white/35"
              />
              <p className="font-serif text-[15px] tracking-[0.03em] text-zinc-200">
                「代码可以改，情绪不能崩」
              </p>
              <p className="mt-1 text-xs font-light tracking-wide text-zinc-500">
                遇事冷静，耐心调试，靠谱交付。
              </p>
            </blockquote>
          </SpotlightCard>
        </motion.section>

        {/* ═══ 生活志趣 ═══ */}
        <motion.section variants={itemVariants} className="space-y-4">
          <h2 className="flex items-center gap-2 text-[11px] font-mono uppercase tracking-[0.26em] text-zinc-500">
            <FiCompass className="h-3.5 w-3.5 text-zinc-600" />
            Beyond Code · 代码之外
          </h2>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {hobbies.map(h => {
              const Icon = h.icon
              return (
                <SpotlightCard
                  key={h.title}
                  className="group rounded-[28px] border border-white/[0.06] bg-zinc-900/35 p-6 backdrop-blur-md transition-all duration-300 hover:-translate-y-0.5 hover:border-white/14 hover:bg-zinc-900/55"
                >
                  <div className="flex items-center justify-between mb-4">
                    <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-white/[0.08] bg-white/[0.03] text-zinc-400 transition-colors group-hover:text-white">
                      <Icon className="h-4 w-4" />
                    </div>
                    <span className="text-[10px] font-mono uppercase tracking-[0.18em] text-zinc-600">
                      {h.en}
                    </span>
                  </div>
                  <h3 className="text-sm font-semibold tracking-tight text-white mb-3">
                    {h.title}
                  </h3>
                  <ul className="space-y-2">
                    {h.items.map(item => (
                      <li
                        key={item}
                        className="flex items-center gap-2.5 text-xs sm:text-[13px] font-light text-zinc-400"
                      >
                        <span className="h-1 w-1 rounded-full bg-zinc-600 transition-colors group-hover:bg-zinc-300" />
                        {item}
                      </li>
                    ))}
                  </ul>
                </SpotlightCard>
              )
            })}
          </div>

          <div className="rounded-[24px] border border-white/[0.05] bg-zinc-900/25 px-6 py-4 backdrop-blur-sm">
            <p className="text-xs sm:text-[13px] font-light leading-[1.85] text-zinc-400">
              工作之外是个认真体会日常的人——喜欢杂学与好声音，偶尔吹笛打球，习惯做朋友和同事身边情绪稳定的倾听者，也在慢慢打破慢热，往更舒展开朗的方向走。
            </p>
          </div>
        </motion.section>

        {/* ═══ 性格与当下方向（双栏平衡排版） ═══ */}
        <motion.section variants={itemVariants} className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          {/* 左：性格档案 */}
          <div className="space-y-4">
            <h2 className="flex items-center gap-2 text-[11px] font-mono uppercase tracking-[0.26em] text-zinc-500">
              <FiUser className="h-3.5 w-3.5 text-zinc-600" />
              Character · 性格底色
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              {personality.map(item => (
                <SpotlightCard
                  key={item.label}
                  className="rounded-[24px] border border-white/[0.06] bg-zinc-900/35 p-5 backdrop-blur-md transition-colors hover:border-white/12"
                >
                  <div className="text-[10px] font-mono uppercase tracking-[0.2em] text-zinc-500">
                    {item.label}
                  </div>
                  <div className="mt-2 text-xs sm:text-[13px] font-light leading-relaxed text-zinc-200">
                    {item.value}
                  </div>
                </SpotlightCard>
              ))}
            </div>
          </div>

          {/* 右：当下方向 */}
          <div className="space-y-4">
            <h2 className="flex items-center gap-2 text-[11px] font-mono uppercase tracking-[0.26em] text-zinc-500">
              <FiTarget className="h-3.5 w-3.5 text-zinc-600" />
              Focus · 当下方向
            </h2>
            <SpotlightCard className="rounded-[24px] border border-white/[0.06] bg-zinc-900/35 backdrop-blur-md">
              <ol className="divide-y divide-white/[0.05]">
                {goals.map((goal, idx) => (
                  <li key={idx} className="flex items-start gap-4 px-5 py-4">
                    <span className="mt-0.5 font-mono text-[11px] tabular-nums text-zinc-500">
                      0{idx + 1}
                    </span>
                    <p className="text-xs sm:text-[13px] font-light leading-[1.8] text-zinc-300">
                      {goal}
                    </p>
                  </li>
                ))}
              </ol>
            </SpotlightCard>
          </div>
        </motion.section>

        {/* ═══ 联络 ═══ */}
        <motion.section variants={itemVariants} className="space-y-4">
          <h2 className="flex items-center gap-2 text-[11px] font-mono uppercase tracking-[0.26em] text-zinc-500">
            <FiSend className="h-3.5 w-3.5 text-zinc-600" />
            Connect · 联络方式
          </h2>

          <SpotlightCard className="rounded-[32px] border border-white/[0.07] bg-zinc-900/40 p-6 sm:p-8 backdrop-blur-xl space-y-6">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <p className="text-sm font-light text-zinc-400">
                全平台名字与头像统一，认准 <strong className="font-medium text-zinc-200">PGD</strong>。工作对接、技术交流或闲聊探讨，都欢迎联系。
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
              {contacts.map(item => {
                const Icon = item.icon

                if (item.kind === 'copy') {
                  const isCopied = copiedValue === item.value
                  return (
                    <button
                      key={item.label}
                      type="button"
                      onClick={() => handleCopy(item.value)}
                      className="group/c flex flex-col justify-between rounded-2xl border border-white/[0.07] bg-white/[0.02] p-5 text-left transition-all duration-300 hover:-translate-y-0.5 hover:border-white/18 hover:bg-white/[0.05]"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <Icon className="h-4 w-4 text-zinc-400 transition-colors group-hover/c:text-white" />
                        <span
                          className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-mono transition-colors ${
                            isCopied
                              ? 'border border-emerald-500/30 bg-emerald-500/15 text-emerald-300'
                              : 'text-zinc-500 group-hover/c:text-zinc-300'
                          }`}
                        >
                          <AnimatePresence mode="wait" initial={false}>
                            {isCopied ? (
                              <motion.span
                                key="copied"
                                initial={{ opacity: 0, scale: 0.8 }}
                                animate={{ opacity: 1, scale: 1 }}
                                exit={{ opacity: 0, scale: 0.8 }}
                                transition={{ duration: 0.16, ease: EASE_OUT }}
                                className="inline-flex items-center gap-1"
                              >
                                <FiCheck className="h-3 w-3" />
                                已复制
                              </motion.span>
                            ) : (
                              <motion.span
                                key="copy"
                                initial={{ opacity: 0, scale: 0.8 }}
                                animate={{ opacity: 1, scale: 1 }}
                                exit={{ opacity: 0, scale: 0.8 }}
                                transition={{ duration: 0.16, ease: EASE_OUT }}
                                className="inline-flex items-center gap-1"
                              >
                                <FiCopy className="h-3 w-3" />
                                复制
                              </motion.span>
                            )}
                          </AnimatePresence>
                        </span>
                      </div>
                      <div className="mt-4">
                        <div className="text-sm font-semibold text-white">{item.label}</div>
                        <div className="mt-1 truncate font-mono text-xs text-zinc-300">
                          {item.value}
                        </div>
                        <div className="mt-1.5 text-[11px] font-light text-zinc-500">
                          {item.meta}
                        </div>
                      </div>
                    </button>
                  )
                }

                if (item.kind === 'link') {
                  return (
                    <a
                      key={item.label}
                      href={item.href}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="group/c flex flex-col justify-between rounded-2xl border border-white/[0.07] bg-white/[0.02] p-5 text-left transition-all duration-300 hover:-translate-y-0.5 hover:border-white/18 hover:bg-white/[0.05]"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <Icon className="h-4 w-4 text-zinc-400 transition-colors group-hover/c:text-white" />
                        <FiArrowUpRight className="h-3.5 w-3.5 text-zinc-500 transition-all group-hover/c:translate-x-0.5 group-hover/c:-translate-y-0.5 group-hover/c:text-white" />
                      </div>
                      <div className="mt-4">
                        <div className="text-sm font-semibold text-white">{item.label}</div>
                        <div className="mt-1 truncate font-mono text-xs text-zinc-300">
                          {item.value}
                        </div>
                        <div className="mt-1.5 text-[11px] font-light text-zinc-500">
                          {item.meta}
                        </div>
                      </div>
                    </a>
                  )
                }

                return (
                  <div
                    key={item.label}
                    className="flex flex-col justify-between rounded-2xl border border-white/[0.06] bg-white/[0.015] p-5 text-left"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <Icon className="h-4 w-4 text-zinc-500" />
                      <span className="inline-flex items-center gap-1.5 text-[10px] font-mono text-zinc-500">
                        <span className="h-1.5 w-1.5 rounded-full bg-emerald-400/75" />
                        在线
                      </span>
                    </div>
                    <div className="mt-4">
                      <div className="text-sm font-semibold text-zinc-200">{item.label}</div>
                      <div className="mt-1 font-mono text-xs text-zinc-400">{item.value}</div>
                      <div className="mt-1.5 text-[11px] font-light text-zinc-500">
                        {item.meta}
                      </div>
                    </div>
                  </div>
                )
              })}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-white/[0.05] pt-4 text-xs text-zinc-500">
              <span className="font-light">想先快速了解我的项目思路与经历？</span>
              <Link
                href="/chat"
                className="group inline-flex items-center gap-1.5 font-mono text-zinc-300 transition-colors hover:text-white"
              >
                与执砚人「青砚」聊聊
                <FiArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
              </Link>
            </div>
          </SpotlightCard>
        </motion.section>

        {/* ═══ 极简页脚 ═══ */}
        <motion.footer
          variants={itemVariants}
          className="flex flex-wrap items-center justify-between gap-2 border-t border-white/[0.05] pt-6 text-[10px] font-mono uppercase tracking-[0.22em] text-zinc-600"
        >
          <span className="normal-case tracking-wider text-zinc-500">
            起点决定初速度，定力决定走多远
          </span>
          <span className="text-zinc-700">PGD618.STUDIO · ABOUT</span>
        </motion.footer>
      </motion.div>
    </div>
  )
}
