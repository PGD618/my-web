'use client'

import Link from 'next/link'
import { motion } from 'framer-motion'
import {
  EASE_OUT,
  staggerContainer,
  fadeUpItem,
  slideInXItem,
  maskRiseItem,
} from '@/shared/motion/motion'
import { PageGlow } from '@/shared/ui/PageGlow'
import { SpotlightCard } from '@/shared/ui/SpotlightCard'
import { FiCalendar, FiArrowRight, FiArrowUpRight, FiMessageCircle } from 'react-icons/fi'
import { experiences, typeConfig } from '@/data/experiences'

const containerVariants = staggerContainer({ stagger: 0.085, delay: 0.14 })
const itemVariants = fadeUpItem({ offset: 14, duration: 0.52 })
const timelineCardVariants = slideInXItem({ offset: -16, duration: 0.56 })
const titleMask = maskRiseItem({ delay: 0.06, duration: 0.68 })

export default function ExperiencePage() {
  const workCount = experiences.filter(e => e.type === 'work').length
  const communityCount = experiences.filter(e => e.type === 'community').length

  return (
    <div className="relative h-full overflow-y-auto overflow-x-hidden bg-zinc-950 custom-scrollbar">
      <PageGlow variant="experience" />
      <div
        aria-hidden="true"
        className="studio-grid pointer-events-none fixed inset-0 z-0 opacity-40 [mask-image:radial-gradient(ellipse_at_top,black_30%,transparent_80%)]"
      />

      <motion.div
        variants={containerVariants}
        initial="hidden"
        animate="show"
        className="relative z-10 mx-auto max-w-260 px-6 md:px-[5vw] py-[8vh] space-y-12"
      >
        {/* ═══ Header ═══ */}
        <motion.section variants={itemVariants} className="space-y-6">
          <div className="inline-flex items-center gap-2 rounded-full border border-white/[0.08] bg-white/[0.04] px-3 py-1 text-[10px] font-mono uppercase tracking-[0.2em] text-zinc-400">
            <FiCalendar className="text-blue-400" />
            Experience · 履历
          </div>

          <div className="flex flex-col gap-5 md:flex-row md:items-end md:justify-between">
            <div>
              <h1 className="overflow-hidden pb-1 font-serif text-4xl md:text-5xl font-semibold tracking-[0.02em] text-white leading-[1.18]">
                <motion.span variants={titleMask} className="block">
                  履历<span className="text-zinc-500 font-medium">时间线</span>
                </motion.span>
              </h1>
              <p className="mt-3 max-w-xl text-sm sm:text-base font-light leading-relaxed tracking-wide text-zinc-400">
                从校园社区到 AI Agent 商业平台与具身智能产线，记录每一段扎实的工程步履。
              </p>
            </div>

            <div className="inline-flex items-center gap-3 self-start rounded-2xl border border-white/[0.07] bg-zinc-900/45 px-4 py-2 text-[11px] font-mono text-zinc-400 backdrop-blur-md md:self-auto">
              <span className="tabular-nums text-zinc-200">{workCount} 段实习</span>
              <span className="h-3 w-px bg-white/10" />
              <span className="tabular-nums">{communityCount} 段社团</span>
              <span className="h-3 w-px bg-white/10" />
              <span>本科在读</span>
            </div>
          </div>
        </motion.section>

        {/* ═══ Timeline ═══ */}
        <section className="relative">
          {/* 渐隐竖线：入场时自上而下缓缓落墨 */}
          <motion.div
            aria-hidden="true"
            initial={{ scaleY: 0, opacity: 0.35 }}
            animate={{ scaleY: 1, opacity: 1 }}
            transition={{ duration: 0.85, delay: 0.08, ease: EASE_OUT }}
            className="absolute left-[13px] md:left-[17px] top-3 bottom-3 w-px origin-top bg-linear-to-b from-white/20 via-white/10 to-transparent"
          />

          <div className="space-y-6">
            {experiences.map((exp, idx) => {
              const cfg = typeConfig[exp.type]
              const Icon = exp.icon
              return (
                <motion.div
                  key={exp.id}
                  variants={timelineCardVariants}
                  className="relative pl-10 md:pl-12"
                >
                  {/* 时间线节点：随纵轴下降依次轻绽 */}
                  <motion.div
                    aria-hidden="true"
                    initial={{ scale: 0, opacity: 0 }}
                    animate={{ scale: 1, opacity: 1 }}
                    transition={{ duration: 0.36, delay: 0.22 + idx * 0.1, ease: EASE_OUT }}
                    className="absolute left-[7px] md:left-[11px] top-7 z-10 flex h-3.5 w-3.5 items-center justify-center rounded-full border border-white/15 bg-zinc-950 ring-4 ring-zinc-950"
                  >
                    <span
                      className={`h-1.5 w-1.5 rounded-full ${cfg.dot} ${
                        exp.current ? 'shadow-[0_0_8px_rgba(96,165,250,0.9)]' : 'opacity-80'
                      }`}
                    />
                  </motion.div>

                  {/* 经历卡片 */}
                  <SpotlightCard
                    glowColor={cfg.glow}
                    topHairline={false}
                    className="group rounded-[28px] border border-white/[0.07] bg-zinc-900/40 backdrop-blur-xl transition-all duration-500 hover:-translate-y-0.5 hover:border-white/15 hover:bg-zinc-900/65"
                  >
                    <div className={`h-px w-full bg-linear-to-r ${cfg.hairline}`} />

                    <div className="p-6 md:p-7 space-y-5">
                      {/* 顶部元信息 */}
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-2.5">
                          <span
                            className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[10px] font-mono tracking-wider ${cfg.badge}`}
                          >
                            {cfg.label}
                          </span>
                          {exp.current && (
                            <span className="inline-flex items-center gap-1.5 text-[10px] font-mono text-emerald-400/90">
                              <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 animate-pulse" />
                              进行中
                            </span>
                          )}
                        </div>
                        <span className="font-mono text-[11px] tabular-nums tracking-wider text-zinc-500">
                          {exp.period}
                        </span>
                      </div>

                      {/* 角色与组织 */}
                      <div>
                        <h2 className="text-lg sm:text-xl font-semibold tracking-tight text-white">
                          {exp.role}
                        </h2>
                        <p className="mt-1 flex flex-wrap items-center gap-1.5 text-sm font-light text-zinc-300">
                          <Icon className="h-3.5 w-3.5 shrink-0 text-zinc-500" />
                          <span>{exp.org}</span>
                          {exp.orgDesc && (
                            <span className="font-mono text-xs text-zinc-500">
                              · {exp.orgDesc}
                            </span>
                          )}
                        </p>
                      </div>

                      {/* 描述 */}
                      <p className="text-sm font-light leading-[1.85] text-zinc-400">
                        {exp.description}
                      </p>

                      {/* 关键成果 */}
                      <ul className="space-y-2">
                        {exp.highlights.map((h, idx) => (
                          <li
                            key={idx}
                            className="flex items-start gap-2.5 text-xs sm:text-[13px] font-light leading-[1.75] text-zinc-400"
                          >
                            <span
                              className={`mt-2 h-1 w-1 shrink-0 rounded-full ${cfg.dot} opacity-70`}
                            />
                            <span>{h}</span>
                          </li>
                        ))}
                      </ul>

                      {/* 底部标签 + 青砚追问 */}
                      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-white/[0.05] pt-4">
                        <div className="flex flex-wrap gap-1.5">
                          {exp.tags.map(tag => (
                            <span
                              key={tag}
                              className="rounded-md border border-white/[0.05] bg-white/[0.03] px-2.5 py-0.5 font-mono text-[10px] tracking-wide text-zinc-400"
                            >
                              {tag}
                            </span>
                          ))}
                        </div>

                        <Link
                          href={`/chat?q=${encodeURIComponent(exp.askPrompt)}`}
                          className="group/ask inline-flex items-center gap-1.5 text-[11px] font-mono text-zinc-500 transition-colors hover:text-zinc-200"
                        >
                          <FiMessageCircle className="h-3 w-3" />
                          <span>问问青砚</span>
                          <FiArrowUpRight className="h-3 w-3 transition-transform group-hover/ask:translate-x-0.5 group-hover/ask:-translate-y-0.5" />
                        </Link>
                      </div>
                    </div>
                  </SpotlightCard>
                </motion.div>
              )
            })}
          </div>
        </section>

        {/* ═══ 底部串联与页脚 ═══ */}
        <motion.div
          variants={itemVariants}
          className="flex flex-wrap items-center justify-between gap-4 border-t border-white/[0.05] pt-6"
        >
          <span className="inline-flex items-center gap-2 text-[11px] font-mono text-zinc-500">
            <span className="h-1.5 w-1.5 rounded-full bg-zinc-600 animate-pulse" />
            To be continued · 行路未止
          </span>

          <div className="flex items-center gap-5 text-xs font-mono text-zinc-500">
            <Link
              href="/projects"
              className="group inline-flex items-center gap-1 transition-colors hover:text-white"
            >
              对应作品与模块
              <FiArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
            </Link>
            <Link
              href="/about"
              className="group inline-flex items-center gap-1 transition-colors hover:text-white"
            >
              关于我
              <FiArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
            </Link>
          </div>
        </motion.div>
      </motion.div>
    </div>
  )
}
