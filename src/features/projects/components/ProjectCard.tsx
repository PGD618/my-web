import { FiMessageCircle } from 'react-icons/fi'
import type { Project } from '@/data/projects'
import { SpotlightCard } from '@/shared/ui/SpotlightCard'
import { openAIPet } from '@/features/ai-pet/openAIPet'
import { ProjectBadge, ProjectStatusDot } from './ProjectBadge'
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
  onClick,
}: {
  project: Project
  variant: keyof typeof VARIANTS
  onClick: () => void
}) {
  const v = VARIANTS[variant]
  const Title = variant === 'grid' ? 'h3' : 'h2'

  return (
    <SpotlightCard onClick={onClick} className={`group ${v.card}`} topHairline={false}>
      {/* 1px 极细主题顶光线条，替代高饱和厚色条，更克制高级 */}
      <div className={`h-px w-full bg-linear-to-r ${project.gradient}`} />

      <div className={v.body}>
        <div className="space-y-5">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <ProjectBadge project={project} />
              <ProjectStatusDot status={project.status} />
            </div>
            <span className="text-[10px] font-mono tabular-nums text-zinc-600 uppercase tracking-widest shrink-0">
              {project.year}
            </span>
          </div>

          <div>
            <Title className={v.title}>{project.title}</Title>
            <p className={v.subtitle}>{project.subtitle}</p>
          </div>

          <p className={v.description}>{project.description}</p>
        </div>

        <div className="space-y-4 pt-1">
          <TagList tags={project.tags} />

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-white/[0.05] pt-4">
            <ExternalLinks
              links={project.links}
              rowClassName={v.linksRow}
              linkClassName={v.link}
              arrow="on-hover"
              stopPropagation
              newTabOnlyForHttp={variant === 'grid'}
            />

            {project.action === 'open-ai-pet' && (
              <button
                type="button"
                onClick={e => {
                  e.stopPropagation()
                  openAIPet('介绍一下你和这个主站的整体架构')
                }}
                className="inline-flex items-center gap-1.5 rounded-full border border-blue-400/25 bg-blue-500/10 px-3 py-1 text-[11px] font-mono text-blue-300 transition-colors hover:border-blue-400/40 hover:bg-blue-500/20"
              >
                <FiMessageCircle className="h-3 w-3" />
                唤醒青砚
              </button>
            )}
          </div>
        </div>
      </div>
    </SpotlightCard>
  )
}
