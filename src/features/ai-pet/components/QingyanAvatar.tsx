import Image from 'next/image'
import { AVATAR_SRC, PERSONA } from './persona'

interface QingyanAvatarProps {
  size?: 'sm' | 'md' | 'lg'
  active?: boolean
}

/**
 * 裁剪立绘上半身肖像至精致圆形徽章中，避免全身立绘缩到小尺寸时五官模糊、显得粗糙。
 */
export function QingyanAvatar({ size = 'sm', active = false }: QingyanAvatarProps) {
  if (size === 'lg') {
    return (
      <div className="relative flex items-center justify-center">
        {/* 极克制的双层细光晕环，无廉价高饱和霓虹雾 */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -inset-3 rounded-full border border-white/[0.04]"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -inset-6 rounded-full border border-white/[0.02]"
        />
        <div className="relative h-16 w-16 rounded-full bg-linear-to-b from-white/20 via-white/[0.06] to-white/[0.02] p-px shadow-[0_14px_40px_-12px_rgba(0,0,0,0.9)]">
          <div className="relative h-full w-full overflow-hidden rounded-full bg-zinc-900">
            <Image
              src={AVATAR_SRC}
              alt={PERSONA.name}
              width={256}
              height={256}
              className="h-full w-full scale-[2.15] object-cover object-[50%_18%]"
              priority
              unoptimized
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 rounded-full shadow-[inset_0_1px_1px_rgba(255,255,255,0.22)]"
            />
          </div>
        </div>
      </div>
    )
  }

  const dim = size === 'md' ? 'h-8 w-8' : 'h-7 w-7'

  return (
    <div className={`relative ${dim} shrink-0`}>
      <div className="relative h-full w-full overflow-hidden rounded-full bg-zinc-900 ring-1 ring-white/[0.12] shadow-[inset_0_1px_0_rgba(255,255,255,0.14)]">
        <Image
          src={AVATAR_SRC}
          alt={PERSONA.name}
          width={128}
          height={128}
          className="h-full w-full scale-[2.15] object-cover object-[50%_18%]"
          unoptimized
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
