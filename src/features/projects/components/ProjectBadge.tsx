import { FiCode, FiStar, FiBriefcase, FiBox, FiGitBranch } from 'react-icons/fi'
import type { Project } from '@/data/projects'

const CATEGORY_STYLE = {
  module: {
    icon: FiBox,
    label: 'Module',
    className: 'bg-blue-500/10 border-blue-500/20 text-blue-300',
  },
  opensource: {
    icon: FiGitBranch,
    label: 'Open Source',
    className: 'bg-amber-500/10 border-amber-500/20 text-amber-300',
  },
  internship: {
    icon: FiBriefcase,
    label: 'Internship',
    className: 'bg-violet-500/10 border-violet-500/20 text-violet-300',
  },
  product: {
    icon: FiStar,
    label: 'Product',
    className: 'bg-emerald-500/10 border-emerald-500/20 text-emerald-300',
  },
} as const

export function ProjectBadge({ project }: { project: Project }) {
  const cfg = CATEGORY_STYLE[project.category] ?? {
    icon: FiCode,
    label: 'Project',
    className: 'bg-zinc-500/10 border-zinc-500/20 text-zinc-400',
  }
  const Icon = cfg.icon

  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full border text-[9px] font-mono uppercase tracking-[0.16em] ${cfg.className}`}
    >
      <Icon className="w-2.5 h-2.5" />
      {cfg.label}
    </span>
  )
}

export function ProjectStatusDot({ status }: { status: Project['status'] }) {
  if (status === 'live') {
    return (
      <span className="inline-flex items-center gap-1.5 text-[10px] font-mono uppercase tracking-[0.16em] text-emerald-400/80">
        <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.7)]" />
        Live
      </span>
    )
  }
  if (status === 'building') {
    return (
      <span className="inline-flex items-center gap-1.5 text-[10px] font-mono uppercase tracking-[0.16em] text-amber-400/80">
        <span className="h-1.5 w-1.5 rounded-full bg-amber-400 animate-pulse" />
        Building
      </span>
    )
  }
  return null
}
