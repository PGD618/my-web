import type { KeyboardEvent } from 'react'
import Image from 'next/image'
import Link from 'next/link'
import { FiArrowUpRight, FiGitBranch, FiImage, FiLock, FiMessageCircle, FiTag } from 'react-icons/fi'
import type { Project, ProjectReleaseInfo } from '@/data/projects'
import { SpotlightCard } from '@/shared/ui/SpotlightCard'
import { ProjectBadge, ProjectDerivativeBadge, ProjectStatusDot } from './ProjectBadge'
import { TagList } from './TagList'
import { ExternalLinks } from './ExternalLinks'

const VARIANTS = {
  featured: {
    card: 'rounded-[32px] bg-zinc-900/45 border border-white/[0.08] backdrop-blur-xl transition-all duration-500 hover:bg-zinc-900/70 hover:border-white/15 hover:-translate-y-0.5 cursor-pointer',
    body: 'p-7 md:p-9 space-y-5',
    title: 'text-white font-semibold text-2xl tracking-tight group-hover:text-white transition-colors',
    subtitle: 'text-zinc-500 text-xs font-mono mt-1 tracking-wide',
    description: 'text-zinc-300/90 text-sm font-light leading-[1.85] max-w-2xl',
    linksRow: 'flex flex-wrap items-center gap-4 pt-1',
    link: 'inline-flex items-center gap-1.5 text-[11px] font-mono text-zinc-400 hover:text-white transition-colors uppercase tracking-wider',
  },
  grid: {
    card: 'rounded-[28px] bg-zinc-900/35 border border-white/[0.06] backdrop-blur-md transition-all duration-500 hover:bg-zinc-900/60 hover:border-white/15 hover:-translate-y-0.5 cursor-pointer h-full',
    body: 'p-6 md:p-7 space-y-5 flex flex-col justify-between h-full',
    title: 'text-white font-semibold text-lg tracking-tight group-hover:text-white transition-colors',
    subtitle: 'text-zinc-500 text-xs font-mono mt-0.5 tracking-wide',
    description: 'text-zinc-400 text-sm font-light leading-relaxed',
    linksRow: 'flex flex-wrap items-center gap-3 pt-1',
    link: 'inline-flex items-center gap-1.5 text-[11px] font-mono text-zinc-500 hover:text-white transition-colors uppercase tracking-wider',
  },
} as const

export function ProjectCard({
  project,
  variant,
  release,
  onClick,
}: {
  project: Project
  variant: keyof typeof VARIANTS
  release?: ProjectReleaseInfo
  onClick: () => void
}) {
  const v = VARIANTS[variant]
  const Title = variant === 'grid' ? 'h3' : 'h2'
  const isArchived = project.maintenance === 'archived'
  const effectiveRelease = release ?? project.fallbackRelease
  const preview = variant === 'featured' ? project.showcase?.[0] : undefined

  const handleKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.target !== e.currentTarget) return
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault()
      onClick()
    }
  }

  return (
    <SpotlightCard
      role="button"
      tabIndex={0}
      aria-label={`查看 ${project.title} 详情`}
      onClick={onClick}
      onKeyDown={handleKeyDown}
      className={`group focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/30 ${v.card} ${isArchived ? 'bg-zinc-900/25 border-white/[0.05]' : ''}`}
      topHairline={false}
    >
      {/* 1px 极细主题顶光线条，归档项目自动降饱和以示区分 */}
      <div
        className={`h-px w-full bg-linear-to-r ${project.gradient} ${
          isArchived ? 'opacity-35 grayscale' : ''
        }`}
      />

      <div className={v.body}>
        <div className={preview ? 'grid grid-cols-1 lg:grid-cols-12 gap-7 items-center' : 'space-y-5'}>
          <div className={preview ? 'lg:col-span-7 space-y-5' : 'space-y-5'}>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2.5">
                <ProjectBadge project={project} />
                <ProjectDerivativeBadge basedOn={project.basedOn} archived={isArchived} />
                <ProjectStatusDot status={project.status} maintenance={project.maintenance} />
                {effectiveRelease && !isArchived && (
                  <span className="inline-flex items-center gap-1 rounded-full border border-amber-400/20 bg-amber-500/[0.08] px-2.5 py-0.5 font-mono text-[10px] tracking-wider text-amber-300/90">
                    <FiTag className="h-2.5 w-2.5" />
                    {effectiveRelease.tagName}
                  </span>
                )}
              </div>
              <span className="text-[10px] font-mono tabular-nums text-zinc-600 uppercase tracking-widest shrink-0">
                {project.year}
              </span>
            </div>

            <div>
              <Title className={`${v.title} ${isArchived ? 'text-zinc-200' : ''}`}>
                {project.title}
              </Title>
              <p className={v.subtitle}>{project.subtitle}</p>
            </div>

            <p className={`${v.description} ${isArchived ? 'text-zinc-500' : ''}`}>
              {project.description}
            </p>

            {/* 开源二创上游致谢：让访客一眼分清原创与二创，并直达上游原作者仓库 */}
            {project.basedOn && project.basedOn.length > 0 && (
              <div className="rounded-2xl border border-white/[0.07] bg-white/[0.02] px-3.5 py-2.5 text-[11px] leading-relaxed text-zinc-400">
                <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
                  <span className="inline-flex items-center gap-1 font-mono text-[10px] tracking-wider text-zinc-500">
                    <FiGitBranch className="h-2.5 w-2.5 text-amber-300/80" />
                    致谢上游：
                  </span>
                  {project.basedOn.map(upstream => (
                    <a
                      key={upstream.url}
                      href={upstream.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={e => e.stopPropagation()}
                      className="inline-flex items-center gap-0.5 font-mono text-[11px] text-zinc-300 underline decoration-white/15 underline-offset-4 transition-colors hover:text-white hover:decoration-white/40"
                    >
                      {upstream.name}
                      <FiArrowUpRight className="h-2.5 w-2.5 text-zinc-500" />
                    </a>
                  ))}
                </div>
              </div>
            )}

            {/* 动态跟踪最新版本进度（随 GitHub Release 自动刷新，不写死在正文里） */}
            {variant === 'featured' && effectiveRelease && !isArchived && effectiveRelease.summary && (
              <div className="rounded-2xl border border-amber-400/15 bg-amber-500/[0.04] px-4 py-3 text-xs leading-relaxed text-zinc-300">
                <span className="mr-2 inline-flex items-center rounded-md bg-amber-500/15 px-1.5 py-0.5 font-mono text-[10px] text-amber-300">
                  {effectiveRelease.tagName} 新进展
                </span>
                <span className="font-light text-zinc-400">{effectiveRelease.summary}</span>
              </div>
            )}
          </div>

          {preview && preview.type === 'image' && (
            <div className="lg:col-span-5">
              <div className="relative aspect-[16/10] overflow-hidden rounded-2xl border border-white/[0.09] bg-zinc-950 shadow-2xl shadow-black/50 transition-transform duration-500 group-hover:scale-[1.015]">
                <Image
                  src={preview.src}
                  alt={preview.title}
                  fill
                  sizes="(max-width: 1024px) 90vw, 380px"
                  className="object-cover object-top"
                />
                {project.showcase && project.showcase.length > 1 && (
                  <span className="absolute right-2.5 bottom-2.5 inline-flex items-center gap-1 rounded-full border border-white/12 bg-zinc-950/80 px-2.5 py-0.5 font-mono text-[10px] text-zinc-300 backdrop-blur-md">
                    <FiImage className="h-2.5 w-2.5" />
                    {project.showcase.length} 张预览
                  </span>
                )}
              </div>
            </div>
          )}
        </div>

        <div className="space-y-4 pt-1">
          <TagList tags={project.tags} />

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-white/[0.05] pt-4">
            {project.links.length > 0 ? (
              <ExternalLinks
                links={project.links}
                rowClassName={v.linksRow}
                linkClassName={v.link}
                arrow="on-hover"
                stopPropagation
                newTabOnlyForHttp={variant === 'grid'}
              />
            ) : project.deploymentNote ? (
              <span className="inline-flex items-center gap-1.5 text-[11px] font-mono text-zinc-500 tracking-wider">
                <FiLock className="h-3 w-3 text-zinc-600" />
                {project.deploymentNote}
              </span>
            ) : (
              <span />
            )}

            {project.action === 'open-ai-pet' ? (
              <Link
                href={`/chat?q=${encodeURIComponent(project.askPrompt)}`}
                onClick={e => e.stopPropagation()}
                className="inline-flex items-center gap-1.5 rounded-full border border-blue-400/25 bg-blue-500/10 px-3 py-1 text-[11px] font-mono text-blue-300 transition-colors hover:border-blue-400/40 hover:bg-blue-500/20"
              >
                <FiMessageCircle className="h-3 w-3" />
                进入青砚
              </Link>
            ) : (
              <Link
                href={`/chat?q=${encodeURIComponent(project.askPrompt)}`}
                onClick={e => e.stopPropagation()}
                className="inline-flex items-center gap-1.5 text-[11px] font-mono text-zinc-500 transition-colors hover:text-zinc-200"
              >
                <FiMessageCircle className="h-3 w-3" />
                问青砚
              </Link>
            )}
          </div>
        </div>
      </div>
    </SpotlightCard>
  )
}
