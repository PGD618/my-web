'use client'

import Image from 'next/image'
import { motion } from 'framer-motion'
import { AVATAR_SRC, PERSONA } from './persona'

interface QingyanAvatarProps {
  size?: 'sm' | 'md' | 'lg'
  active?: boolean
}

/**
 * 青砚完整立绘展示：保留完整全身形象不做裁切。
 * - lg：欢迎页中央陈列，配极克制的落地投影、微光地平线与极缓呼吸微动，静谧有生命感；
 * - sm/md：顶栏与消息流内的极简深色圆角徽章。
 */
export function QingyanAvatar({ size = 'sm', active = false }: QingyanAvatarProps) {
  if (size === 'lg') {
    return (
      <div className="relative flex flex-col items-center justify-center">
        {/* 背后极轻柔的冷白微光，随呼吸缓缓明暗 */}
        <motion.div
          aria-hidden="true"
          animate={{ opacity: [0.6, 1, 0.6], scale: [0.96, 1.04, 0.96] }}
          transition={{ duration: 5.2, repeat: Infinity, ease: 'easeInOut' }}
          className="pointer-events-none absolute top-1/2 left-1/2 h-32 w-24 -translate-x-1/2 -translate-y-1/2 rounded-full bg-white/[0.05] blur-2xl"
        />

        {/* 完整全身立绘：3px 极轻呼吸微动，遵循 MotionConfig reducedMotion */}
        <motion.div
          animate={{ y: [0, -3, 0] }}
          transition={{ duration: 5.2, repeat: Infinity, ease: 'easeInOut' }}
          className="relative z-10 h-40 w-32"
        >
          <Image
            src={AVATAR_SRC}
            alt={PERSONA.name}
            width={420}
            height={580}
            sizes="128px"
            className="h-full w-full scale-[1.08] object-contain drop-shadow-[0_14px_24px_rgba(0,0,0,0.65)]"
            priority
          />
        </motion.div>

        {/* 极简落地阴影与 1px 细地平线，随立绘微呼吸轻微收缩 */}
        <motion.div
          aria-hidden="true"
          animate={{ scaleX: [1, 0.92, 1], opacity: [0.85, 0.68, 0.85] }}
          transition={{ duration: 5.2, repeat: Infinity, ease: 'easeInOut' }}
          className="pointer-events-none -mt-2 h-2 w-16 rounded-full bg-black/80 blur-[5px]"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none mt-1 h-px w-28 bg-linear-to-r from-transparent via-white/[0.14] to-transparent"
        />
      </div>
    )
  }

  const dim = size === 'md' ? 'h-9 w-9' : 'h-8 w-8'

  return (
    <div className={`relative ${dim} shrink-0`}>
      <div className="relative flex h-full w-full items-center justify-center overflow-hidden rounded-xl border border-white/[0.09] bg-zinc-900/90 p-0.5 shadow-[inset_0_1px_0_rgba(255,255,255,0.08)]">
        <Image
          src={AVATAR_SRC}
          alt={PERSONA.name}
          width={420}
          height={580}
          sizes="36px"
          className="h-full w-full scale-[1.12] object-contain"
        />
      </div>
      {active && (
        <span
          aria-hidden="true"
          className="absolute -right-0.5 -bottom-0.5 h-2.5 w-2.5 rounded-full border-2 border-zinc-950 bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.75)]"
        />
      )}
    </div>
  )
}
