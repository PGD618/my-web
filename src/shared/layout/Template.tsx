'use client'

import { useEffect, useState } from 'react'
import { usePathname } from 'next/navigation'
import { motion, useReducedMotion, type TargetAndTransition, type Transition } from 'framer-motion'
import { EASE_CURTAIN, EASE_OUT } from '@/shared/motion/motion'
import {
  commitPathname,
  peekRouteTransition,
  type RouteTransitionKind,
} from '@/shared/motion/routeDirection'

interface ContentMotionSpec {
  initial: TargetAndTransition
  animate: TargetAndTransition
  transition: Transition
}

const CONTENT_SPECS: Record<RouteTransitionKind, ContentMotionSpec> = {
  initial: {
    initial: { opacity: 0, y: 10 },
    animate: { opacity: 1, y: 0 },
    transition: { duration: 0.42, ease: EASE_OUT },
  },
  curtain: {
    initial: { opacity: 0.25, scale: 0.968 },
    animate: { opacity: 1, scale: 1 },
    transition: { duration: 0.62, ease: EASE_OUT },
  },
  'ink-bloom': {
    initial: { clipPath: 'circle(8% at 50% 42%)', opacity: 0.45, scale: 0.985 },
    animate: {
      clipPath: 'circle(145% at 50% 42%)',
      opacity: 1,
      scale: 1,
      transitionEnd: { clipPath: 'none' },
    },
    transition: { duration: 0.72, ease: EASE_OUT },
  },
  blueprint: {
    initial: { clipPath: 'inset(0% 100% 0% 0%)', x: 24, opacity: 0.55 },
    animate: {
      clipPath: 'inset(0% 0% 0% 0%)',
      x: 0,
      opacity: 1,
      transitionEnd: { clipPath: 'none' },
    },
    transition: { duration: 0.62, ease: EASE_CURTAIN },
  },
  unfurl: {
    initial: { clipPath: 'inset(0% 0% 100% 0%)', y: -14, opacity: 0.5 },
    animate: {
      clipPath: 'inset(0% 0% 0% 0%)',
      y: 0,
      opacity: 1,
      transitionEnd: { clipPath: 'none' },
    },
    transition: { duration: 0.64, ease: EASE_CURTAIN },
  },
  focus: {
    initial: { opacity: 0, scale: 1.036, filter: 'blur(9px)' },
    animate: {
      opacity: 1,
      scale: 1,
      filter: 'blur(0px)',
      transitionEnd: { filter: 'none' },
    },
    transition: { duration: 0.62, ease: EASE_OUT },
  },
  vault: {
    initial: { clipPath: 'inset(50% 0% 50% 0%)', opacity: 0.4, scale: 0.99 },
    animate: {
      clipPath: 'inset(0% 0% 0% 0%)',
      opacity: 1,
      scale: 1,
      transitionEnd: { clipPath: 'none' },
    },
    transition: { duration: 0.58, ease: EASE_CURTAIN },
  },
}

/** 装饰性转场前景层：全部 pointer-events-none，纯 GPU 合成，播完即卸载 */
function TransitionOverlay({
  kind,
  onComplete,
}: {
  kind: Exclude<RouteTransitionKind, 'initial'>
  onComplete: () => void
}) {
  if (kind === 'curtain') {
    return (
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 z-40 overflow-hidden">
        <motion.div
          initial={{ x: '0%' }}
          animate={{ x: '-100%' }}
          transition={{ duration: 0.6, ease: EASE_CURTAIN }}
          className="absolute inset-y-0 left-0 w-1/2 border-r border-white/[0.14] bg-zinc-950"
        />
        <motion.div
          initial={{ x: '0%' }}
          animate={{ x: '100%' }}
          transition={{ duration: 0.6, ease: EASE_CURTAIN }}
          onAnimationComplete={onComplete}
          className="absolute inset-y-0 right-0 w-1/2 border-l border-white/[0.14] bg-zinc-950"
        />
        <motion.div
          initial={{ opacity: 0.85, scaleY: 0.35 }}
          animate={{ opacity: 0, scaleY: 1 }}
          transition={{ duration: 0.45, ease: EASE_OUT }}
          className="absolute inset-y-0 left-1/2 w-px -translate-x-1/2 bg-linear-to-b from-transparent via-white/40 to-transparent"
        />
      </div>
    )
  }

  if (kind === 'ink-bloom') {
    return (
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 z-40 overflow-hidden">
        <motion.div
          initial={{ scale: 0.3, opacity: 0 }}
          animate={{ scale: 3.4, opacity: [0, 0.45, 0] }}
          transition={{ duration: 0.78, times: [0, 0.25, 1], ease: EASE_OUT }}
          onAnimationComplete={onComplete}
          className="absolute left-1/2 top-[42%] h-64 w-64 -translate-x-1/2 -translate-y-1/2 rounded-full border border-blue-300/25 shadow-[0_0_40px_rgba(96,165,250,0.08)]"
        />
        <motion.div
          initial={{ scale: 0.18, opacity: 0 }}
          animate={{ scale: 2.3, opacity: [0, 0.35, 0] }}
          transition={{ duration: 0.66, delay: 0.05, times: [0, 0.3, 1], ease: EASE_OUT }}
          className="absolute left-1/2 top-[42%] h-52 w-52 -translate-x-1/2 -translate-y-1/2 rounded-full border border-white/15"
        />
      </div>
    )
  }

  if (kind === 'blueprint') {
    return (
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 z-40 overflow-hidden">
        <motion.div
          initial={{ x: '-100%', opacity: 0.95 }}
          animate={{ x: '0%', opacity: [0.95, 0.9, 0] }}
          transition={{
            x: { duration: 0.62, ease: EASE_CURTAIN },
            opacity: { duration: 0.68, times: [0, 0.82, 1], ease: 'easeOut' },
          }}
          onAnimationComplete={onComplete}
          className="absolute inset-0"
        >
          {/* trailing soft drafting glow + crisp 1px leading scan line */}
          <div className="absolute inset-y-0 right-0 w-20 bg-linear-to-r from-transparent to-white/[0.04]" />
          <div className="absolute inset-y-0 right-0 w-px bg-linear-to-b from-transparent via-white/40 to-transparent" />
        </motion.div>
      </div>
    )
  }

  if (kind === 'unfurl') {
    return (
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 z-40 overflow-hidden">
        <motion.div
          initial={{ y: '-100%', opacity: 0.95 }}
          animate={{ y: '0%', opacity: [0.95, 0.88, 0] }}
          transition={{
            y: { duration: 0.64, ease: EASE_CURTAIN },
            opacity: { duration: 0.7, times: [0, 0.82, 1], ease: 'easeOut' },
          }}
          onAnimationComplete={onComplete}
          className="absolute inset-0"
        >
          <div className="absolute inset-x-0 bottom-0 h-16 bg-linear-to-b from-transparent to-white/[0.035]" />
          <div className="absolute inset-x-0 bottom-0 h-px bg-linear-to-r from-transparent via-white/35 to-transparent" />
        </motion.div>
      </div>
    )
  }

  if (kind === 'focus') {
    return (
      <motion.div
        aria-hidden="true"
        initial={{ scale: 1.05, opacity: 0 }}
        animate={{ scale: 1, opacity: [0, 0.75, 0] }}
        transition={{ duration: 0.76, times: [0, 0.35, 1], ease: EASE_OUT }}
        onAnimationComplete={onComplete}
        className="pointer-events-none absolute inset-6 md:inset-10 z-40"
      >
        <span className="absolute top-0 left-0 h-5 w-5 border-t border-l border-white/25" />
        <span className="absolute top-0 right-0 h-5 w-5 border-t border-r border-white/25" />
        <span className="absolute bottom-0 left-0 h-5 w-5 border-b border-l border-white/25" />
        <span className="absolute bottom-0 right-0 h-5 w-5 border-b border-r border-white/25" />
      </motion.div>
    )
  }

  // vault (/admin*)
  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-0 z-40 overflow-hidden">
      <motion.div
        initial={{ y: '0%', opacity: 0.9 }}
        animate={{ y: '-100%', opacity: [0.9, 0.75, 0] }}
        transition={{
          y: { duration: 0.58, ease: EASE_CURTAIN },
          opacity: { duration: 0.64, times: [0, 0.78, 1], ease: 'easeOut' },
        }}
        className="absolute inset-x-0 top-0 h-1/2 border-b border-emerald-400/40 bg-zinc-950/90"
      />
      <motion.div
        initial={{ y: '0%', opacity: 0.9 }}
        animate={{ y: '100%', opacity: [0.9, 0.75, 0] }}
        transition={{
          y: { duration: 0.58, ease: EASE_CURTAIN },
          opacity: { duration: 0.64, times: [0, 0.78, 1], ease: 'easeOut' },
        }}
        onAnimationComplete={onComplete}
        className="absolute inset-x-0 bottom-0 h-1/2 border-t border-emerald-400/40 bg-zinc-950/90"
      />
    </div>
  )
}

/**
 * 空间签名式页面转场：
 * 每个板块拥有独立且克制的入场几何语言（画卷启幕 / 宣纸滴墨 / 架构扫描 / 长卷徐展 / 柔焦定格 / 静室双闸），
 * 全程纯暗色矿物质感与 1px 细光，完结即清理 clipPath/filter 并卸载前景层。
 */
export default function Template({ children }: { children: React.ReactNode }) {
  const pathname = usePathname()
  const prefersReducedMotion = useReducedMotion()
  const [kind] = useState<RouteTransitionKind>(() => peekRouteTransition(pathname))
  const [overlayVisible, setOverlayVisible] = useState(() => kind !== 'initial')

  useEffect(() => {
    commitPathname(pathname)
  }, [pathname])

  const spec = prefersReducedMotion ? CONTENT_SPECS.initial : CONTENT_SPECS[kind]

  return (
    <div className="relative h-full w-full overflow-hidden">
      {!prefersReducedMotion && overlayVisible && kind !== 'initial' && (
        <TransitionOverlay kind={kind} onComplete={() => setOverlayVisible(false)} />
      )}

      <motion.div
        initial={spec.initial}
        animate={spec.animate}
        transition={spec.transition}
        transformTemplate={(_, generated) => generated || 'translateZ(0)'}
        className="h-full w-full"
      >
        {children}
      </motion.div>
    </div>
  )
}
