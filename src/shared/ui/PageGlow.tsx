// 页面背景的两个模糊光斑。各页面的位置、颜色、大小不完全一样，用 variant 区分；
// 类名必须是完整的字面量，Tailwind 才能扫描到，不要拼接。

const GLOWS = {
  // 后台各页、登录页
  admin: [
    'pointer-events-none fixed -top-[10%] -left-[10%] h-[40%] w-[40%] rounded-full bg-blue-500/10 blur-[120px] z-0',
    'pointer-events-none fixed -bottom-[10%] -right-[10%] h-[40%] w-[40%] rounded-full bg-purple-500/10 blur-[120px] z-0',
  ],
  home: [
    'pointer-events-none absolute -top-[10%] -left-[10%] h-[40%] w-[40%] rounded-full bg-blue-500/10 blur-[120px] z-0',
    'pointer-events-none absolute -bottom-[10%] -right-[10%] h-[40%] w-[40%] rounded-full bg-purple-500/10 blur-[120px] z-0',
  ],
  about: [
    'pointer-events-none fixed -top-[20%] -left-[10%] h-[50%] w-[50%] rounded-full bg-purple-500/5 blur-[150px] z-0',
    'pointer-events-none fixed -bottom-[20%] -right-[10%] h-[50%] w-[50%] rounded-full bg-blue-500/5 blur-[150px] z-0',
  ],
  experience: [
    'pointer-events-none fixed -top-[15%] -left-[10%] h-[45%] w-[45%] rounded-full bg-blue-500/5 blur-[150px] z-0',
    'pointer-events-none fixed -bottom-[15%] -right-[10%] h-[45%] w-[45%] rounded-full bg-purple-500/5 blur-[150px] z-0',
  ],
  projects: [
    'pointer-events-none fixed -top-[15%] -right-[10%] h-[45%] w-[45%] rounded-full bg-indigo-500/5 blur-[150px] z-0',
    'pointer-events-none fixed -bottom-[15%] -left-[10%] h-[45%] w-[45%] rounded-full bg-amber-500/5 blur-[150px] z-0',
  ],
  notes: [
    'pointer-events-none fixed -top-[15%] -left-[10%] h-[45%] w-[45%] rounded-full bg-emerald-500/[0.06] blur-[150px] z-0',
    'pointer-events-none fixed -bottom-[15%] -right-[10%] h-[45%] w-[45%] rounded-full bg-zinc-400/[0.05] blur-[150px] z-0',
  ],
  status: [
    'pointer-events-none fixed -top-[12%] -left-[10%] h-[42%] w-[42%] rounded-full bg-blue-500/[0.07] blur-[140px] z-0',
    'pointer-events-none fixed -bottom-[12%] -right-[10%] h-[42%] w-[42%] rounded-full bg-purple-500/[0.07] blur-[140px] z-0',
  ],
  danger: [
    'pointer-events-none fixed -top-[12%] -left-[10%] h-[42%] w-[42%] rounded-full bg-red-500/[0.08] blur-[140px] z-0',
    'pointer-events-none fixed -bottom-[12%] -right-[10%] h-[42%] w-[42%] rounded-full bg-zinc-500/[0.06] blur-[140px] z-0',
  ],
} as const

export function PageGlow({ variant }: { variant: keyof typeof GLOWS }) {
  const [first, second] = GLOWS[variant]
  return (
    <>
      <div aria-hidden="true" className={`${first} ambient-drift-a`} />
      <div aria-hidden="true" className={`${second} ambient-drift-b`} />
    </>
  )
}
