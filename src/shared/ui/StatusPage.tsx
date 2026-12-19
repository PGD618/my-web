import type { ReactNode } from 'react'
import { PageGlow } from '@/shared/ui/PageGlow'

// error.tsx、global-error.tsx、not-found.tsx 共用的工作室状态页。
// 不用 hooks，服务端组件和客户端组件都能直接复用。

export const STATUS_PRIMARY_BUTTON =
  'inline-flex items-center justify-center gap-2 rounded-full bg-white px-5 py-2.5 text-xs sm:text-sm font-medium tracking-wide text-zinc-950 transition-all hover:bg-zinc-200 active:scale-[0.98]'

export const STATUS_SECONDARY_BUTTON =
  'inline-flex items-center justify-center gap-2 rounded-full border border-white/10 bg-white/[0.03] px-5 py-2.5 text-xs sm:text-sm font-light tracking-wide text-zinc-300 transition-all hover:border-white/20 hover:bg-white/[0.07] hover:text-white active:scale-[0.98]'

const TONE_STYLES = {
  neutral: {
    badge: 'border-white/[0.08] bg-white/[0.03] text-zinc-400',
    dot: 'bg-zinc-400 shadow-[0_0_8px_rgba(161,161,170,0.65)]',
    hairline: 'via-white/15',
    code: 'from-white via-zinc-300 to-zinc-700',
  },
  danger: {
    badge: 'border-red-500/20 bg-red-500/[0.08] text-red-300',
    dot: 'bg-red-400 shadow-[0_0_8px_rgba(248,113,113,0.8)]',
    hairline: 'via-red-400/25',
    code: 'from-red-200 via-red-300/80 to-zinc-700',
  },
} as const

interface StatusContentProps {
  badge: string
  badgeTone: keyof typeof TONE_STYLES
  /** 可选大号状态码（如 404 / 500） */
  code?: string
  heading: string
  description: string
  digest?: string
  actions: ReactNode
  footer?: ReactNode
  className?: string
}

/** 只有内容卡，不含全屏外壳；global-error 需要自己包 html/body 时使用 */
export function StatusContent({
  badge,
  badgeTone,
  code,
  heading,
  description,
  digest,
  actions,
  footer,
  className = '',
}: StatusContentProps) {
  const tone = TONE_STYLES[badgeTone]

  return (
    <div className={`relative z-10 w-full max-w-lg space-y-5 ${className}`}>
      <div className="relative overflow-hidden rounded-[32px] border border-white/[0.08] bg-zinc-900/45 px-7 py-10 text-center shadow-2xl shadow-black/60 backdrop-blur-2xl sm:px-11 sm:py-12">
        {/* 顶部 1px 克制高光线 */}
        <div
          aria-hidden="true"
          className={`pointer-events-none absolute inset-x-10 top-0 h-px bg-linear-to-r from-transparent ${tone.hairline} to-transparent`}
        />

        <div className="space-y-6">
          <div
            className={`inline-flex items-center gap-2 rounded-full border px-3.5 py-1.5 font-mono text-[10px] uppercase tracking-[0.22em] ${tone.badge}`}
          >
            <span className={`h-1.5 w-1.5 rounded-full ${tone.dot}`} />
            {badge}
          </div>

          {code && (
            <div
              aria-hidden="true"
              className={`select-none bg-linear-to-b ${tone.code} bg-clip-text font-mono text-[clamp(4.25rem,12vw,6.25rem)] font-semibold leading-none tracking-[-0.06em] text-transparent`}
            >
              {code}
            </div>
          )}

          <div className="space-y-2.5">
            <h1 className="font-serif text-2xl font-semibold tracking-[0.04em] text-white sm:text-[28px]">
              {heading}
            </h1>
            <p className="mx-auto max-w-sm text-sm font-light leading-[1.85] tracking-wide text-zinc-400">
              {description}
            </p>
          </div>

          {digest && (
            <div className="mx-auto inline-flex max-w-full items-center gap-2 rounded-xl border border-white/[0.07] bg-zinc-950/70 px-3.5 py-2 font-mono text-[10px] tracking-[0.16em] text-zinc-500">
              <span className="uppercase text-zinc-600">Digest</span>
              <span className="truncate text-zinc-400">{digest}</span>
            </div>
          )}

          <div className="h-px w-full bg-linear-to-r from-transparent via-white/[0.08] to-transparent" />

          <div className="pt-0.5">{actions}</div>
        </div>
      </div>

      {footer && <div className="text-center">{footer}</div>}
    </div>
  )
}

/** 填满所在区域、带点阵与环境微光的工作室状态页 */
export function StatusPage(props: StatusContentProps) {
  return (
    <div className="custom-scrollbar relative flex h-full w-full items-center justify-center overflow-y-auto overflow-x-hidden bg-zinc-950 px-6 py-10">
      <PageGlow variant={props.badgeTone === 'danger' ? 'danger' : 'status'} />
      <div
        aria-hidden="true"
        className="studio-grid pointer-events-none fixed inset-0 z-0 opacity-45 [mask-image:radial-gradient(ellipse_at_center,black_25%,transparent_75%)]"
      />
      <StatusContent {...props} />
    </div>
  )
}
