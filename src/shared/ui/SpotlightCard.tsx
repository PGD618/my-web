'use client'

import { useRef, type HTMLAttributes, type MouseEvent, type ReactNode } from 'react'

interface SpotlightCardProps extends HTMLAttributes<HTMLDivElement> {
  children: ReactNode
  /** 极轻微的鼠标跟随光晕颜色，默认微白光 */
  glowColor?: string
  /** 是否在顶部渲染一条 1px 渐隐高光线 */
  topHairline?: boolean
}

/**
 * 极简工作室风卡片容器：
 * 通过 CSS 变量更新光标位置，不触发 React 重渲染；
 * hover 时呈现克制的表面聚光 + 1px 边框微光追踪，质感细腻且不喧哗。
 */
export function SpotlightCard({
  children,
  className = '',
  glowColor = 'rgba(255, 255, 255, 0.06)',
  topHairline = true,
  onMouseMove,
  ...rest
}: SpotlightCardProps) {
  const ref = useRef<HTMLDivElement>(null)

  const handleMouseMove = (e: MouseEvent<HTMLDivElement>) => {
    const el = ref.current
    if (el) {
      const rect = el.getBoundingClientRect()
      el.style.setProperty('--spotlight-x', `${e.clientX - rect.left}px`)
      el.style.setProperty('--spotlight-y', `${e.clientY - rect.top}px`)
    }
    onMouseMove?.(e)
  }

  return (
    <div
      ref={ref}
      onMouseMove={handleMouseMove}
      className={`group/spot relative overflow-hidden ${className}`}
      {...rest}
    >
      {topHairline && (
        <div className="pointer-events-none absolute inset-x-8 top-0 z-10 h-px bg-linear-to-r from-transparent via-white/15 to-transparent" />
      )}
      {/* 表面微光 */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 z-0 opacity-0 transition-opacity duration-500 group-hover/spot:opacity-100"
        style={{
          background: `radial-gradient(360px circle at var(--spotlight-x, 50%) var(--spotlight-y, 0%), ${glowColor}, transparent 70%)`,
        }}
      />
      {/* 1px 光标追踪边框高光，自动继承外层圆角 */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 z-10 rounded-[inherit] p-px opacity-0 transition-opacity duration-500 group-hover/spot:opacity-100"
        style={{
          background:
            'radial-gradient(240px circle at var(--spotlight-x, 50%) var(--spotlight-y, 0%), rgba(255, 255, 255, 0.24), transparent 70%)',
          WebkitMask: 'linear-gradient(#fff 0 0) content-box, linear-gradient(#fff 0 0)',
          WebkitMaskComposite: 'xor',
          maskComposite: 'exclude',
        }}
      />
      <div className="relative z-10 h-full">{children}</div>
    </div>
  )
}
