'use client'

import Link from 'next/link'
import * as DialogPrimitive from '@radix-ui/react-dialog'
import { VisuallyHidden } from '@radix-ui/react-visually-hidden'
import { motion } from 'framer-motion'
import {
  FiX,
  FiArrowUpRight,
  FiMessageCircle,
  FiArchive,
  FiDownload,
  FiPackage,
  FiGitBranch,
  FiGithub,
  FiLock,
} from 'react-icons/fi'
import type { Project, ProjectReleaseInfo } from '@/data/projects'
import { slideInXItem, staggerContainer } from '@/shared/motion/motion'
import { ProjectBadge, ProjectDerivativeBadge, ProjectStatusDot } from './ProjectBadge'
import { ProjectShowcaseCarousel } from './ProjectShowcaseCarousel'
import { TagList } from './TagList'

const sheetContainer = staggerContainer({ stagger: 0.05, delay: 0.08 })
const sheetSection = slideInXItem({ offset: 16, duration: 0.45 })

function formatSizeMb(bytes: number): string {
  if (!bytes || bytes <= 0) return ''
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}

export function ProjectDetailSheet({
  project,
  release,
  open,
  onOpenChange,
}: {
  project: Project | null
  release?: ProjectReleaseInfo
  open: boolean
  onOpenChange: (v: boolean) => void
}) {
  if (!project) return null

  const d = project.detail
  const hasDetail = d && (d.background || d.role || d.highlights?.length || d.learnings)
  const isArchived = project.maintenance === 'archived'
  const effectiveRelease = !isArchived ? (release ?? project.fallbackRelease) : undefined

  return (
    <DialogPrimitive.Root open={open} onOpenChange={onOpenChange}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="sheet-overlay fixed inset-0 z-100 bg-black/60 backdrop-blur-sm" />

        <DialogPrimitive.Content className="sheet-content fixed right-0 top-0 z-101 h-full w-[92%] md:w-[68%] lg:w-[60%] max-w-210 bg-zinc-950 border-l border-white/10 outline-none">
          <VisuallyHidden>
            <DialogPrimitive.Title>{project.title} 详情</DialogPrimitive.Title>
            <DialogPrimitive.Description>{project.subtitle}</DialogPrimitive.Description>
          </VisuallyHidden>

          <div className="h-full overflow-y-auto custom-scrollbar">
            {/* 关闭按钮 */}
            <div className="sticky top-0 z-20 flex justify-end p-4 md:p-6 bg-zinc-950/85 backdrop-blur-md">
              <DialogPrimitive.Close asChild>
                <button
                  type="button"
                  aria-label="关闭详情"
                  className="flex items-center justify-center w-8 h-8 rounded-full bg-white/5 border border-white/10 text-zinc-400 hover:text-white hover:bg-white/10 transition-colors"
                >
                  <FiX className="w-4 h-4" />
                </button>
              </DialogPrimitive.Close>
            </div>

            <motion.div
              key={project.id}
              variants={sheetContainer}
              initial="hidden"
              animate="show"
              className="px-6 md:px-10 pb-14 md:pb-16 space-y-8 -mt-4"
            >
              {/* 顶线 + 标题 */}
              <motion.div variants={sheetSection} className="space-y-4">
                <div
                  className={`h-px w-24 bg-linear-to-r ${project.gradient} ${
                    isArchived ? 'opacity-40 grayscale' : ''
                  }`}
                />
                <div>
                  <h2 className="font-serif text-2xl md:text-3xl font-semibold text-white tracking-[0.02em]">
                    {project.title}
                  </h2>
                  <p className="text-zinc-500 text-sm font-mono mt-1 tracking-wide">
                    {project.subtitle}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-3">
                  <ProjectBadge project={project} />
                  <ProjectDerivativeBadge basedOn={project.basedOn} archived={isArchived} />
                  <ProjectStatusDot status={project.status} maintenance={project.maintenance} />
                  <span className="text-[11px] font-mono tabular-nums text-zinc-600 uppercase tracking-widest">
                    {project.year}
                  </span>
                </div>
              </motion.div>

              {/* 开源二创声明与上游致谢 */}
              {project.basedOn && project.basedOn.length > 0 && (
                <motion.div
                  variants={sheetSection}
                  className="rounded-2xl border border-amber-400/20 bg-amber-500/[0.04] p-4 sm:p-5 space-y-3"
                >
                  <div className="flex items-center gap-2 text-[11px] font-mono tracking-wider text-amber-300/95">
                    <FiGitBranch className="h-3.5 w-3.5 shrink-0" />
                    <span>开源二创声明 · 致谢上游原作者</span>
                  </div>
                  <p className="text-xs font-light leading-[1.8] text-zinc-300">
                    {project.attributionNote ??
                      '本项目基于以下开源项目进行个人定制与二次开发，核心设计与版权归属上游原作者。'}
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {project.basedOn.map(upstream => (
                      <a
                        key={upstream.url}
                        href={upstream.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 rounded-xl border border-white/[0.1] bg-zinc-950/60 px-3 py-1.5 font-mono text-[11px] text-zinc-200 transition-colors hover:border-amber-400/35 hover:text-white"
                      >
                        <FiGithub className="h-3.5 w-3.5 text-zinc-400" />
                        <span>{upstream.label ?? `上游原作 · ${upstream.name}`}</span>
                        <FiArrowUpRight className="h-3 w-3 text-zinc-500" />
                      </a>
                    ))}
                  </div>
                </motion.div>
              )}

              {/* 不再维护提示 */}
              {isArchived && (
                <motion.div
                  variants={sheetSection}
                  className="flex items-start gap-3 rounded-2xl border border-white/[0.07] bg-white/[0.02] px-4 py-3.5 text-xs font-light leading-relaxed text-zinc-400"
                >
                  <FiArchive className="mt-0.5 h-3.5 w-3.5 shrink-0 text-zinc-500" />
                  <span>
                    {project.archivedNote ?? '该项目当前不再维护，此处保留历史架构与实践记录，后续如重启维护将重新开放。'}
                  </span>
                </motion.div>
              )}

              {/* 视觉展示轮播（截图 / 视频） */}
              {project.showcase && project.showcase.length > 0 && (
                <motion.div variants={sheetSection} className="space-y-3">
                  <h3 className="text-[11px] font-bold uppercase tracking-[0.25em] text-zinc-500 flex items-center gap-2">
                    <span className="w-4 h-px bg-zinc-700" />
                    界面与功能预览
                  </h3>
                  <ProjectShowcaseCarousel items={project.showcase} />
                </motion.div>
              )}

              {/* 版本发布（仅积极维护中的项目展示 Release，不展示 Star 与 commit 流水） */}
              {effectiveRelease && (
                <motion.div variants={sheetSection} className="space-y-3">
                  <h3 className="text-[11px] font-bold uppercase tracking-[0.25em] text-zinc-500 flex items-center gap-2">
                    <span className="w-4 h-px bg-zinc-700" />
                    最新版本 · Release
                  </h3>
                  <div className="rounded-2xl border border-white/[0.08] bg-zinc-900/45 p-5 space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2.5">
                        <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-400/25 bg-amber-500/10 px-2.5 py-0.5 font-mono text-[11px] text-amber-300">
                          <FiPackage className="h-3 w-3" />
                          {effectiveRelease.tagName}
                        </span>
                        <span className="text-sm font-medium text-zinc-200">
                          {effectiveRelease.name}
                        </span>
                      </div>
                      {effectiveRelease.publishedAt && (
                        <span className="font-mono text-[10px] tabular-nums text-zinc-500">
                          {effectiveRelease.publishedAt}
                        </span>
                      )}
                    </div>

                    {effectiveRelease.highlights && effectiveRelease.highlights.length > 0 ? (
                      <ul className="space-y-2">
                        {effectiveRelease.highlights.map((item, idx) => (
                          <li
                            key={idx}
                            className="flex items-start gap-2.5 text-xs sm:text-[13px] font-light leading-[1.75] text-zinc-300"
                          >
                            <span className="mt-2 h-1 w-1 shrink-0 rounded-full bg-amber-400/75" />
                            <span>{item}</span>
                          </li>
                        ))}
                      </ul>
                    ) : (
                      effectiveRelease.summary && (
                        <p className="text-xs sm:text-[13px] font-light leading-[1.8] text-zinc-400">
                          {effectiveRelease.summary}
                        </p>
                      )
                    )}

                    {effectiveRelease.assets.length > 0 ? (
                      <div className="space-y-2.5 pt-1">
                        <div className="flex flex-wrap gap-2">
                          {effectiveRelease.assets.slice(0, 7).map(asset => (
                            <a
                              key={asset.name}
                              href={asset.url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1.5 rounded-xl border border-white/[0.08] bg-white/[0.03] px-3 py-1.5 text-[11px] font-mono text-zinc-300 transition-colors hover:border-white/20 hover:bg-white/[0.07] hover:text-white"
                            >
                              <FiDownload className="h-3 w-3 text-amber-300/80" />
                              <span>{asset.label || asset.platform}</span>
                              {asset.size > 0 && (
                                <span className="text-[10px] text-zinc-500">
                                  {formatSizeMb(asset.size)}
                                </span>
                              )}
                            </a>
                          ))}
                        </div>
                        <a
                          href={effectiveRelease.htmlUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-[11px] font-mono text-zinc-500 transition-colors hover:text-zinc-200"
                        >
                          查看完整发布说明
                          <FiArrowUpRight className="h-3 w-3" />
                        </a>
                      </div>
                    ) : (
                      <div className="pt-1">
                        <a
                          href={effectiveRelease.htmlUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1.5 text-xs font-mono text-zinc-400 transition-colors hover:text-white"
                        >
                          查看 GitHub Releases 发布页（Windows / Linux / macOS）
                          <FiArrowUpRight className="h-3.5 w-3.5" />
                        </a>
                      </div>
                    )}
                  </div>
                </motion.div>
              )}

              {/* 项目背景 */}
              {d?.background && (
                <motion.div variants={sheetSection} className="space-y-3">
                  <h3 className="text-[11px] font-bold uppercase tracking-[0.25em] text-zinc-500 flex items-center gap-2">
                    <span className="w-4 h-px bg-zinc-700" />
                    项目背景
                  </h3>
                  <p className="text-zinc-300 text-sm leading-[1.9]">{d.background}</p>
                </motion.div>
              )}

              {/* 我的角色 */}
              {d?.role && (
                <motion.div variants={sheetSection} className="space-y-3">
                  <h3 className="text-[11px] font-bold uppercase tracking-[0.25em] text-zinc-500 flex items-center gap-2">
                    <span className="w-4 h-px bg-zinc-700" />
                    我的角色
                  </h3>
                  <p className="text-zinc-300 text-sm leading-[1.9]">{d.role}</p>
                </motion.div>
              )}

              {/* 技术亮点 */}
              {d?.highlights && d.highlights.length > 0 && (
                <motion.div variants={sheetSection} className="space-y-3">
                  <h3 className="text-[11px] font-bold uppercase tracking-[0.25em] text-zinc-500 flex items-center gap-2">
                    <span className="w-4 h-px bg-zinc-700" />
                    技术亮点
                  </h3>
                  <ul className="space-y-2.5">
                    {d.highlights.map((h, i) => (
                      <li key={i} className="flex items-start gap-2.5 text-zinc-300 text-sm leading-[1.8]">
                        <span className="mt-2 w-1 h-1 rounded-full bg-zinc-600 shrink-0" />
                        {h}
                      </li>
                    ))}
                  </ul>
                </motion.div>
              )}

              {/* 技术栈 */}
              <motion.div variants={sheetSection} className="space-y-3">
                <h3 className="text-[11px] font-bold uppercase tracking-[0.25em] text-zinc-500 flex items-center gap-2">
                  <span className="w-4 h-px bg-zinc-700" />
                  技术栈
                </h3>
                <TagList tags={project.tags} size="md" />
              </motion.div>

              {/* 收获与反思 */}
              {d?.learnings && (
                <motion.div variants={sheetSection} className="space-y-3">
                  <h3 className="text-[11px] font-bold uppercase tracking-[0.25em] text-zinc-500 flex items-center gap-2">
                    <span className="w-4 h-px bg-zinc-700" />
                    收获与反思
                  </h3>
                  <p className="text-zinc-300 text-sm leading-[1.9]">{d.learnings}</p>
                </motion.div>
              )}

              {!hasDetail && (
                <motion.div variants={sheetSection} className="space-y-3">
                  <h3 className="text-[11px] font-bold uppercase tracking-[0.25em] text-zinc-500 flex items-center gap-2">
                    <span className="w-4 h-px bg-zinc-700" />
                    简介
                  </h3>
                  <p className="text-zinc-300 text-sm leading-[1.9]">{project.description}</p>
                </motion.div>
              )}

              {/* 链接与青砚联动 */}
              <motion.div variants={sheetSection} className="space-y-3">
                <h3 className="text-[11px] font-bold uppercase tracking-[0.25em] text-zinc-500 flex items-center gap-2">
                  <span className="w-4 h-px bg-zinc-700" />
                  链接与青砚联动
                </h3>
                <div className="flex flex-wrap items-center gap-4">
                  <Link
                    href={`/chat?q=${encodeURIComponent(project.askPrompt)}`}
                    onClick={() => onOpenChange(false)}
                    className="inline-flex items-center gap-1.5 rounded-full bg-white px-4 py-1.5 text-xs font-medium text-zinc-950 transition-colors hover:bg-zinc-200"
                  >
                    <FiMessageCircle className="w-3.5 h-3.5" />
                    {project.action === 'open-ai-pet' ? '立即体验青砚' : '让青砚聊聊这个项目'}
                  </Link>
                  {project.links.map(link => {
                    const preserveCase = /[^\x00-\x7f]|\//.test(link.label)
                    return (
                      <a
                        key={link.label}
                        href={link.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className={`inline-flex items-center gap-1.5 text-[12px] font-mono text-zinc-400 hover:text-white transition-colors tracking-wider ${
                          preserveCase ? 'normal-case' : 'uppercase'
                        }`}
                      >
                        {link.icon && <link.icon className="w-3.5 h-3.5" />}
                        {link.label}
                        <FiArrowUpRight className="w-3 h-3" />
                      </a>
                    )
                  })}
                  {project.deploymentNote && (
                    <span className="inline-flex items-center gap-1.5 rounded-full border border-white/[0.08] bg-white/[0.03] px-3 py-1 text-[11px] font-mono text-zinc-400 tracking-wider">
                      <FiLock className="h-3 w-3 text-zinc-500" />
                      {project.deploymentNote}
                    </span>
                  )}
                </div>
              </motion.div>
            </motion.div>
          </div>
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  )
}
