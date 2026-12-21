import { FiCode, FiStar, FiBriefcase, FiBox, FiGitBranch, FiArchive } from 'react-icons/fi'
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
  const archived = project.maintenance === 'archived'

  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full border text-[9px] font-mono uppercase tracking-[0.16em] ${
        archived
          ? 'bg-white/[0.02] border-white/[0.08] text-zinc-500'
          : cfg.className
      }`}
    >
      <Icon className="w-2.5 h-2.5" />
      {cfg.label}
    </span>
  )
}

export function ProjectDerivativeBadge({
  basedOn,
  archived = false,
}: {
  basedOn?: Project['basedOn']
  archived?: boolean
}) {
  if (!basedOn || basedOn.length === 0) return null

  return (
    <span
      title={`基于开源项目 ${basedOn.map(item => item.name).join('、')} 二次开发`}
      className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 font-mono text-[10px] tracking-wider ${
        archived
          ? 'border-white/[0.08] bg-white/[0.02] text-zinc-500'
          : 'border-amber-400/25 bg-amber-500/[0.08] text-amber-300/95'
      }`}
    >
      <FiGitBranch className="h-2.5 w-2.5" />
      开源二创
    </span>
  )
}

export function ProjectStatusDot({
  status,
  maintenance,
}: {
  status: Project['status']
  maintenance?: Project['maintenance']
}) {
  if (maintenance === 'archived' || status === 'archived') {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full border border-white/[0.08] bg-white/[0.02] px-2 py-0.5 text-[10px] font-mono tracking-wider text-zinc-500">
        <FiArchive className="h-2.5 w-2.5 text-zinc-600" />
        不再维护
      </span>
    )
  }
  if (status === 'live') {
    return (
      <span className="inline-flex items-center gap-1.5 text-[10px] font-mono tracking-wider text-emerald-400/85">
        <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.7)]" />
        维护中
      </span>
    )
  }
  if (status === 'building') {
    return (
      <span className="inline-flex items-center gap-1.5 text-[10px] font-mono tracking-wider text-amber-400/85">
        <span className="h-1.5 w-1.5 rounded-full bg-amber-400 animate-pulse" />
        构建中
      </span>
    )
  }
  return null
}
