'use client'

import { useEffect, useState } from 'react'
import { usePathname } from 'next/navigation'
import { motion } from 'framer-motion'
import { EASE_OUT } from '@/shared/motion/motion'
import {
  commitPathname,
  peekRouteDirection,
  type RouteDirection,
} from '@/shared/motion/routeDirection'

const INITIAL_BY_DIRECTION: Record<
  RouteDirection,
  { opacity: number; y: number; scale: number }
> = {
  initial: { opacity: 0, y: 8, scale: 1 },
  forward: { opacity: 0, y: 18, scale: 0.993 },
  backward: { opacity: 0, y: -18, scale: 0.993 },
  vault: { opacity: 0, y: 0, scale: 0.988 },
}

const DURATION_BY_DIRECTION: Record<RouteDirection, number> = {
  initial: 0.38,
  forward: 0.46,
  backward: 0.46,
  vault: 0.48,
}

/**
 * 方向感页面转场（「砚光转场」）：
 * - 依据侧边栏空间顺序感知 forward / backward / vault 方向，与侧栏滑动光条呼应；
 * - 仅在路由切换（非首屏加载）时于视口顶端掠过一条 1px 极淡光线与轻墨幕，内敛不喧哗；
 * - 保持 translateZ(0) 避免 fixed 背景在动效结束时发生 68px 跳变，且不使用残留模糊层。
 */
export default function Template({ children }: { children: React.ReactNode }) {
  const pathname = usePathname()
  const [direction] = useState<RouteDirection>(() => peekRouteDirection(pathname))

  useEffect(() => {
    commitPathname(pathname)
  }, [pathname])

  const initial = INITIAL_BY_DIRECTION[direction]
  const duration = DURATION_BY_DIRECTION[direction]
  const showArrivalSheen = direction !== 'initial'

  return (
    <div className="relative h-full w-full overflow-hidden">
      {/* 极细 1px 顶部掠光线：路由切换瞬间轻拂而过，随即隐去 */}
      {showArrivalSheen && (
        <motion.div
          aria-hidden="true"
          initial={{ scaleX: 0.08, opacity: 0 }}
          animate={{ scaleX: 1, opacity: [0, 0.9, 0] }}
          transition={{
            scaleX: { duration: 0.65, ease: EASE_OUT },
            opacity: { duration: 0.78, times: [0, 0.28, 1], ease: 'easeOut' },
          }}
          className={`pointer-events-none absolute inset-x-0 top-0 z-40 h-px origin-center bg-linear-to-r from-transparent ${
            direction === 'vault' ? 'via-emerald-400/40' : 'via-white/30'
          } to-transparent`}
        />
      )}

      {/* 极轻暗色墨幕退散：让切页过渡有胶片叠化质感而非硬切 */}
      {showArrivalSheen && (
        <motion.div
          aria-hidden="true"
          initial={{ opacity: 0.34 }}
          animate={{ opacity: 0 }}
          transition={{ duration: 0.44, ease: EASE_OUT }}
          className="pointer-events-none absolute inset-0 z-30 bg-zinc-950"
        />
      )}

      <motion.div
        initial={initial}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration, ease: EASE_OUT }}
        transformTemplate={(_, generated) => generated || 'translateZ(0)'}
        className="h-full w-full"
      >
        {children}
      </motion.div>
    </div>
  )
}
