'use client'

import { useState } from 'react'
import Image from 'next/image'
import { AnimatePresence, motion } from 'framer-motion'
import { FiChevronLeft, FiChevronRight, FiMaximize2, FiX } from 'react-icons/fi'
import type { ProjectMediaItem } from '@/data/projects'
import { EASE_OUT } from '@/shared/motion/motion'

export function ProjectShowcaseCarousel({ items }: { items: ProjectMediaItem[] }) {
  const [index, setIndex] = useState(0)
  const [direction, setDirection] = useState(1)
  const [lightboxOpen, setLightboxOpen] = useState(false)

  if (items.length === 0) return null

  const safeIndex = index < items.length ? index : 0
  const current = items[safeIndex]

  const go = (next: number, dir: number) => {
    const wrapped = (next + items.length) % items.length
    setDirection(dir)
    setIndex(wrapped)
  }

  return (
    <div className="space-y-2.5">
      <div className="overflow-hidden rounded-2xl border border-white/[0.08] bg-zinc-900/65 shadow-xl shadow-black/40">
        {/* 极简暗色展台顶栏 */}
        <div className="flex items-center justify-between border-b border-white/[0.06] bg-white/[0.02] px-4 py-2">
          <div className="flex items-center gap-2 min-w-0">
            <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-amber-400/80" />
            <span className="truncate text-xs font-medium tracking-wide text-zinc-200">
              {current.title}
            </span>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <span className="font-mono text-[10px] tabular-nums tracking-widest text-zinc-500">
              {String(safeIndex + 1).padStart(2, '0')} / {String(items.length).padStart(2, '0')}
            </span>
            {current.type === 'image' && (
              <button
                type="button"
                onClick={() => setLightboxOpen(true)}
                aria-label="放大查看预览图"
                className="inline-flex h-6 w-6 items-center justify-center rounded-md text-zinc-500 transition-colors hover:bg-white/[0.06] hover:text-zinc-200"
              >
                <FiMaximize2 className="h-3 w-3" />
              </button>
            )}
          </div>
        </div>

        {/* 展示舞台（支持真实界面截图或宣传视频） */}
        <div className="group/stage relative aspect-[16/10] w-full overflow-hidden bg-zinc-950">
          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={current.src}
              initial={{ opacity: 0, x: direction > 0 ? 18 : -18 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: direction > 0 ? -18 : 18 }}
              transition={{ duration: 0.28, ease: EASE_OUT }}
              className="relative h-full w-full"
            >
              {current.type === 'video' ? (
                <video
                  src={current.src}
                  poster={current.poster}
                  controls
                  playsInline
                  className="h-full w-full object-contain bg-black"
                />
              ) : (
                <button
                  type="button"
                  onClick={() => setLightboxOpen(true)}
                  aria-label={`放大查看：${current.title}`}
                  className="relative block h-full w-full cursor-zoom-in focus:outline-none"
                >
                  <Image
                    src={current.src}
                    alt={current.title}
                    fill
                    sizes="(max-width: 768px) 90vw, 720px"
                    className="object-cover object-top"
                    unoptimized
                  />
                </button>
              )}
            </motion.div>
          </AnimatePresence>

          {items.length > 1 && (
            <>
              <button
                type="button"
                onClick={() => go(safeIndex - 1, -1)}
                aria-label="上一张预览"
                className="absolute left-3 top-1/2 z-10 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-full border border-white/12 bg-zinc-950/75 text-zinc-300 opacity-80 backdrop-blur-md transition-all hover:border-white/25 hover:bg-zinc-900 hover:text-white md:opacity-0 md:group-hover/stage:opacity-100"
              >
                <FiChevronLeft className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => go(safeIndex + 1, 1)}
                aria-label="下一张预览"
                className="absolute right-3 top-1/2 z-10 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-full border border-white/12 bg-zinc-950/75 text-zinc-300 opacity-80 backdrop-blur-md transition-all hover:border-white/25 hover:bg-zinc-900 hover:text-white md:opacity-0 md:group-hover/stage:opacity-100"
              >
                <FiChevronRight className="h-4 w-4" />
              </button>
            </>
          )}
        </div>

        {/* 底部说明与指示点 */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-white/[0.05] bg-zinc-950/60 px-4 py-3">
          <p className="min-w-0 flex-1 text-xs font-light leading-relaxed text-zinc-400">
            {current.caption}
          </p>

          {items.length > 1 && (
            <div className="flex items-center gap-1.5 shrink-0">
              {items.map((item, idx) => {
                const active = idx === safeIndex
                return (
                  <button
                    key={item.src}
                    type="button"
                    onClick={() => go(idx, idx > safeIndex ? 1 : -1)}
                    aria-label={`切换到第 ${idx + 1} 张：${item.title}`}
                    className={`h-1.5 rounded-full transition-all duration-300 ${
                      active ? 'w-5 bg-white/85' : 'w-1.5 bg-zinc-700 hover:bg-zinc-500'
                    }`}
                  />
                )
              })}
            </div>
          )}
        </div>
      </div>

      {/* 点击放大灯箱预览 */}
      <AnimatePresence>
        {lightboxOpen && current.type === 'image' && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            onClick={() => setLightboxOpen(false)}
            className="fixed inset-0 z-[120] flex items-center justify-center bg-black/85 p-4 sm:p-8 backdrop-blur-md"
          >
            <button
              type="button"
              onClick={() => setLightboxOpen(false)}
              aria-label="关闭大图预览"
              className="absolute right-5 top-5 flex h-9 w-9 items-center justify-center rounded-full border border-white/15 bg-zinc-900/90 text-zinc-300 transition-colors hover:text-white"
            >
              <FiX className="h-4 w-4" />
            </button>
            <div
              onClick={e => e.stopPropagation()}
              className="relative w-full max-w-5xl overflow-hidden rounded-2xl border border-white/12 bg-zinc-950 shadow-2xl"
            >
              <div className="relative aspect-[16/10] w-full">
                <Image
                  src={current.src}
                  alt={current.title}
                  fill
                  sizes="90vw"
                  className="object-contain"
                  unoptimized
                />
              </div>
              <div className="flex items-center justify-between gap-3 border-t border-white/[0.08] px-5 py-3 text-xs text-zinc-400">
                <span>
                  <strong className="font-medium text-zinc-200">{current.title}</strong> · {current.caption}
                </span>
                {items.length > 1 && (
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => go(safeIndex - 1, -1)}
                      className="rounded-lg border border-white/10 px-2.5 py-1 text-zinc-300 hover:border-white/25 hover:text-white"
                    >
                      上一张
                    </button>
                    <button
                      type="button"
                      onClick={() => go(safeIndex + 1, 1)}
                      className="rounded-lg border border-white/10 px-2.5 py-1 text-zinc-300 hover:border-white/25 hover:text-white"
                    >
                      下一张
                    </button>
                  </div>
                )}
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}
