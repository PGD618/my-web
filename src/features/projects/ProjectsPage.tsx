'use client'

import { useEffect, useState } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import { AnimatePresence, LayoutGroup, motion } from 'framer-motion'
import {
  EASE_OUT,
  SPRING_SNAPPY,
  staggerContainer,
  fadeUpItem,
  maskRiseItem,
} from '@/shared/motion/motion'
import { PageGlow } from '@/shared/ui/PageGlow'
import { FiLayers } from 'react-icons/fi'
import {
  getProjectById,
  projects,
  type Project,
  type ProjectReleaseInfo,
} from '@/data/projects'
import { ProjectCard } from '@/features/projects/components/ProjectCard'
import { ProjectDetailSheet } from '@/features/projects/components/ProjectDetailSheet'

const containerVariants = staggerContainer({ stagger: 0.06, delay: 0.12 })
const itemVariants = fadeUpItem({ offset: 14, duration: 0.5 })
const titleMask = maskRiseItem({ delay: 0.06, duration: 0.68 })

type FilterKey = 'all' | 'active' | 'internship' | 'archived'

const FILTERS: { key: FilterKey; label: string; match: (p: Project) => boolean }[] = [
  { key: 'all', label: '全部', match: () => true },
  { key: 'active', label: '维护中', match: p => p.maintenance === 'active' },
  { key: 'internship', label: '实习项目', match: p => p.category === 'internship' },
  { key: 'archived', label: '不再维护', match: p => p.maintenance === 'archived' },
]

export default function ProjectsPage({
  initialReleases,
}: {
  initialReleases?: Record<string, ProjectReleaseInfo>
}) {
  const router = useRouter()
  const searchParams = useSearchParams()
  const projectIdParam = searchParams.get('id')

  const [filter, setFilter] = useState<FilterKey>('all')
  const hasInitialReleases = Boolean(initialReleases && Object.keys(initialReleases).length > 0)
  const [releases, setReleases] = useState<Record<string, ProjectReleaseInfo>>(
    initialReleases ?? {}
  )

  // 直接以 URL ?id=<slug> 作为单一真相源：支持站内/青砚卡片直达、分享链接与刷新保持
  const selectedProject = getProjectById(projectIdParam) ?? null
  const open = selectedProject !== null

  // 优先使用服务端 ISR 注入的初始 Release，仅在未注入时客户端兜底拉取，消除首屏瀑布流与旧标签闪烁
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
        // fallbackRelease in projects.ts already provides baseline release info
      })
    return () => {
      cancelled = true
    }
  }, [hasInitialReleases])

  const activeFilter = FILTERS.find(f => f.key === filter) ?? FILTERS[0]
  const visible = projects.filter(activeFilter.match)

  const featuredItems = filter === 'all' ? visible.filter(p => p.featured) : []
  const activeGridItems =
    filter === 'all'
      ? visible.filter(p => !p.featured && p.maintenance === 'active')
      : visible.filter(p => p.maintenance === 'active')
  const archivedGridItems =
    filter === 'all'
      ? visible.filter(p => !p.featured && p.maintenance === 'archived')
      : visible.filter(p => p.maintenance === 'archived')

  const handleCardClick = (project: Project) => {
    router.replace(`/projects?id=${encodeURIComponent(project.id)}`, { scroll: false })
  }

  const handleOpenChange = (isOpen: boolean) => {
    if (!isOpen) {
      router.replace('/projects', { scroll: false })
    }
  }

  return (
    <div className="relative h-full overflow-y-auto overflow-x-hidden bg-zinc-950 custom-scrollbar">
      <PageGlow variant="projects" />
      <div
        aria-hidden="true"
        className="studio-grid pointer-events-none fixed inset-0 z-0 opacity-35"
      />

      <motion.div
        variants={containerVariants}
        initial="hidden"
        animate="show"
        className="relative z-10 mx-auto max-w-260 px-6 md:px-[5vw] py-[8vh] space-y-12"
      >
        {/* ═══ Header ═══ */}
        <motion.section variants={itemVariants} className="space-y-6">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/[0.04] border border-white/[0.08] text-[10px] font-mono text-zinc-400 uppercase tracking-[0.2em]">
            <FiLayers className="text-blue-400" />
            Works &amp; Modules · 作品与独立模块
          </div>

          <div className="flex flex-col gap-6 md:flex-row md:items-end md:justify-between">
            <div>
              <h1 className="overflow-hidden pb-1 font-serif text-4xl md:text-5xl font-semibold tracking-[0.02em] text-white leading-[1.18]">
                <motion.span variants={titleMask} className="block">
                  构建与<span className="text-zinc-500 font-medium">实验场</span>
                </motion.span>
              </h1>
              <p className="text-zinc-500 text-base mt-3 font-light tracking-wide max-w-xl">
                持续维护的主力作品与归档历史实践一目了然。点击任意卡片查看界面预览、版本发布与架构细节，也可直接让青砚展开聊聊。
              </p>
            </div>

            {/* 极简分类过滤胶囊：共享元素平滑滑块 */}
            <LayoutGroup id="projects-filter">
              <div className="inline-flex flex-wrap items-center gap-1 rounded-2xl border border-white/[0.07] bg-zinc-900/50 p-1.5 backdrop-blur-md self-start md:self-auto">
                {FILTERS.map(item => {
                  const count = projects.filter(item.match).length
                  const active = filter === item.key
                  return (
                    <button
                      key={item.key}
                      type="button"
                      onClick={() => setFilter(item.key)}
                      className={`relative inline-flex items-center gap-1.5 rounded-xl px-3.5 py-1.5 text-xs transition-colors ${
                        active ? 'text-zinc-950 font-medium' : 'text-zinc-400 hover:text-white'
                      }`}
                    >
                      {active && (
                        <motion.span
                          layoutId="projects-filter-pill"
                          transition={SPRING_SNAPPY}
                          aria-hidden="true"
                          className="absolute inset-0 rounded-xl bg-white shadow-sm"
                        />
                      )}
                      <span className="relative z-10">{item.label}</span>
                      <span className="relative z-10 text-[10px] font-mono tabular-nums text-zinc-600">
                        {count}
                      </span>
                    </button>
                  )
                })}
              </div>
            </LayoutGroup>
          </div>
        </motion.section>

        {/* ═══ 作品与模块列表：切换分类时柔和落位 ═══ */}
        <motion.div variants={itemVariants}>
          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={filter}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              transition={{ duration: 0.24, ease: EASE_OUT }}
              className="space-y-12"
            >
              {/* Flagship 持续维护主力作品 */}
              {featuredItems.length > 0 && (
                <section className="space-y-5">
                  {featuredItems.map(p => (
                    <div key={p.id} id={p.id} className="scroll-mt-8">
                      <ProjectCard
                        project={p}
                        variant="featured"
                        release={releases[p.id]}
                        onClick={() => handleCardClick(p)}
                      />
                    </div>
                  ))}
                </section>
              )}

              {/* 其他维护中项目 */}
              {activeGridItems.length > 0 && (
                <section className="space-y-5">
                  {featuredItems.length > 0 && (
                    <div className="flex items-center gap-4 pt-2">
                      <span className="text-[10px] font-mono uppercase tracking-[0.28em] text-zinc-500">
                        Active Practice · 进行中
                      </span>
                      <div className="h-px flex-1 bg-white/[0.06]" />
                    </div>
                  )}

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                    {activeGridItems.map(p => (
                      <div key={p.id} id={p.id} className="scroll-mt-8 h-full">
                        <ProjectCard
                          project={p}
                          variant="grid"
                          release={releases[p.id]}
                          onClick={() => handleCardClick(p)}
                        />
                      </div>
                    ))}
                  </div>
                </section>
              )}

              {/* 已归档 / 不再维护项目 */}
              {archivedGridItems.length > 0 && (
                <section className="space-y-5">
                  <div className="flex items-center gap-4 pt-2">
                    <span className="text-[10px] font-mono uppercase tracking-[0.28em] text-zinc-600">
                      Archive · 不再维护（后续恢复维护将重新开放）
                    </span>
                    <div className="h-px flex-1 bg-white/[0.05]" />
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                    {archivedGridItems.map(p => (
                      <div key={p.id} id={p.id} className="scroll-mt-8 h-full">
                        <ProjectCard
                          project={p}
                          variant="grid"
                          release={releases[p.id]}
                          onClick={() => handleCardClick(p)}
                        />
                      </div>
                    ))}
                  </div>
                </section>
              )}
            </motion.div>
          </AnimatePresence>
        </motion.div>

        {/* ═══ 未来独立模块扩展槽提示 ═══ */}
        <motion.div variants={itemVariants} className="text-center pt-4">
          <div className="inline-flex items-center gap-2.5 px-5 py-2.5 rounded-full bg-zinc-900/30 border border-dashed border-white/10 text-[11px] text-zinc-500 font-mono">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-400/70 animate-pulse" />
            More independent modules &amp; open-source tools brewing
          </div>
        </motion.div>
      </motion.div>

      <ProjectDetailSheet
        project={selectedProject}
        release={selectedProject ? releases[selectedProject.id] : undefined}
        open={open}
        onOpenChange={handleOpenChange}
      />
    </div>
  )
}
