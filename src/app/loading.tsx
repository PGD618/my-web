import { PageGlow } from '@/shared/ui/PageGlow'

export default function Loading() {
  return (
    <div className="relative h-full w-full overflow-hidden bg-zinc-950 px-6 py-[8vh] md:px-[5vw]">
      <PageGlow variant="status" />
      <div
        aria-hidden="true"
        className="studio-grid pointer-events-none fixed inset-0 z-0 opacity-40 [mask-image:radial-gradient(ellipse_at_top,black_30%,transparent_80%)]"
      />

      <div className="relative z-10 mx-auto max-w-260 space-y-10">
        {/* 页眉骨架 */}
        <div className="space-y-4">
          <div className="h-6 w-32 animate-pulse rounded-full border border-white/[0.06] bg-white/[0.04]" />
          <div className="h-11 w-64 animate-pulse rounded-2xl bg-white/[0.05] sm:w-80" />
          <div className="h-4 w-72 max-w-full animate-pulse rounded-full bg-white/[0.03]" />
        </div>

        <div className="h-px w-full bg-linear-to-r from-white/[0.08] via-white/[0.04] to-transparent" />

        {/* 工作室卡片骨架 */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          {[0, 1].map(item => (
            <div
              key={item}
              className="space-y-4 rounded-[28px] border border-white/[0.06] bg-zinc-900/35 p-7 backdrop-blur-md"
            >
              <div className="flex items-center justify-between">
                <div className="h-9 w-9 animate-pulse rounded-2xl bg-white/[0.05]" />
                <div className="h-5 w-16 animate-pulse rounded-full bg-white/[0.04]" />
              </div>
              <div className="space-y-2.5 pt-2">
                <div className="h-5 w-40 animate-pulse rounded-lg bg-white/[0.05]" />
                <div className="h-3.5 w-full animate-pulse rounded-full bg-white/[0.03]" />
                <div className="h-3.5 w-4/5 animate-pulse rounded-full bg-white/[0.03]" />
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}
