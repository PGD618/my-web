'use client'

/* eslint-disable @next/next/no-img-element -- 公开随记支持来自 Memos 与外链图床的动态图片，直接使用原生 <img> 配合懒加载与 no-referrer，避免开放通配符 Next Image 代理 */

import { useCallback, useEffect, useState } from 'react'
import * as DialogPrimitive from '@radix-ui/react-dialog'
import { VisuallyHidden } from '@radix-ui/react-visually-hidden'
import { AnimatePresence, motion } from 'framer-motion'
import {
  FiChevronLeft,
  FiChevronRight,
  FiExternalLink,
  FiImage,
  FiMaximize2,
  FiX,
} from 'react-icons/fi'
import type { PublicMemoImage } from '@/server/publicMemos'
import { EASE_OUT } from '@/shared/motion/motion'

function NoteImageTile({
  image,
  single,
  onOpen,
}: {
  image: PublicMemoImage
  single: boolean
  onOpen: () => void
}) {
  const [src, setSrc] = useState(image.thumbnailUrl)
  const [failed, setFailed] = useState(false)

  const handleError = () => {
    // 缩略图失败时先平滑回退到原图；若原图也失败再展示降级占位
    if (src !== image.url) {
      setSrc(image.url)
      return
    }
    setFailed(true)
  }

  const frameClass = single
    ? 'max-w-lg aspect-[16/10] sm:aspect-[16/10]'
    : 'aspect-[4/3]'

  if (failed) {
    return (
      <div
        className={`flex flex-col items-center justify-center gap-2 rounded-2xl border border-white/[0.07] bg-zinc-950/60 p-4 text-center text-zinc-500 ${frameClass}`}
      >
        <FiImage className="h-5 w-5 opacity-60" />
        <span className="text-[11px] font-light">图片暂无法加载</span>
        <a
          href={image.url}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1 rounded-full border border-white/10 bg-white/[0.03] px-2.5 py-0.5 text-[10px] text-zinc-400 transition-colors hover:border-white/20 hover:text-zinc-200"
        >
          <span>查看原图</span>
          <FiExternalLink className="h-2.5 w-2.5" />
        </a>
      </div>
    )
  }

  return (
    <button
      type="button"
      onClick={onOpen}
      aria-label={`放大查看图片：${image.alt}`}
      className={`group/img relative block w-full cursor-zoom-in overflow-hidden rounded-2xl border border-white/[0.08] bg-zinc-950/80 focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400/50 ${frameClass}`}
    >
      <img
        src={src}
        alt={image.alt}
        loading="lazy"
        decoding="async"
        referrerPolicy="no-referrer"
        onError={handleError}
        className="h-full w-full object-cover transition-transform duration-500 ease-out group-hover/img:scale-[1.03]"
      />
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-linear-to-t from-black/35 via-transparent to-transparent opacity-0 transition-opacity duration-300 group-hover/img:opacity-100"
      />
      <span
        aria-hidden="true"
        className="pointer-events-none absolute right-2.5 top-2.5 flex h-7 w-7 items-center justify-center rounded-full border border-white/15 bg-zinc-950/75 text-zinc-200 opacity-0 backdrop-blur-md transition-opacity duration-300 group-hover/img:opacity-100"
      >
        <FiMaximize2 className="h-3 w-3" />
      </span>
    </button>
  )
}

export function NoteImageGallery({ images }: { images: PublicMemoImage[] }) {
  const [activeIndex, setActiveIndex] = useState<number | null>(null)
  const [lightboxFailedUrl, setLightboxFailedUrl] = useState<string | null>(null)

  const count = images.length
  const lightboxOpen = activeIndex !== null && count > 0
  const safeIndex = activeIndex !== null && activeIndex < count ? activeIndex : 0
  const current = count > 0 ? images[safeIndex] : null

  const step = useCallback(
    (delta: number) => {
      if (count <= 1) return
      setActiveIndex(prev => {
        if (prev === null) return 0
        return (prev + delta + count) % count
      })
    },
    [count]
  )

  useEffect(() => {
    if (!lightboxOpen) return
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft' && count > 1) {
        e.preventDefault()
        step(-1)
      } else if (e.key === 'ArrowRight' && count > 1) {
        e.preventDefault()
        step(1)
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [lightboxOpen, count, step])

  if (count === 0) return null

  const gridClass =
    count === 1
      ? 'mt-4'
      : count === 2 || count === 4
        ? 'mt-4 grid grid-cols-2 gap-2.5'
        : 'mt-4 grid grid-cols-2 gap-2.5 sm:grid-cols-3'

  const currentFailed = current !== null && lightboxFailedUrl === current.url

  return (
    <>
      <div className={gridClass}>
        {images.map((image, idx) => (
          <NoteImageTile
            key={image.id}
            image={image}
            single={count === 1}
            onOpen={() => {
              setLightboxFailedUrl(null)
              setActiveIndex(idx)
            }}
          />
        ))}
      </div>

      <DialogPrimitive.Root
        open={lightboxOpen}
        onOpenChange={open => {
          if (!open) setActiveIndex(null)
        }}
      >
        <AnimatePresence>
          {lightboxOpen && current && (
            <DialogPrimitive.Portal forceMount>
              <DialogPrimitive.Overlay asChild forceMount>
                <motion.div
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 0.2 }}
                  className="fixed inset-0 z-[120] bg-black/85 backdrop-blur-md"
                />
              </DialogPrimitive.Overlay>

              <DialogPrimitive.Content asChild forceMount aria-modal="true">
                <motion.div
                  initial={{ opacity: 0, scale: 0.97 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.97 }}
                  transition={{ duration: 0.2, ease: EASE_OUT }}
                  onClick={() => setActiveIndex(null)}
                  className="fixed inset-0 z-[121] flex items-center justify-center p-4 outline-none sm:p-8"
                >
                  <VisuallyHidden>
                    <DialogPrimitive.Title>随记图片大图预览</DialogPrimitive.Title>
                    <DialogPrimitive.Description>{current.alt}</DialogPrimitive.Description>
                  </VisuallyHidden>

                  <DialogPrimitive.Close asChild>
                    <button
                      type="button"
                      aria-label="关闭大图预览"
                      className="absolute right-5 top-5 z-10 flex h-9 w-9 items-center justify-center rounded-full border border-white/15 bg-zinc-900/90 text-zinc-300 transition-colors hover:border-white/30 hover:text-white"
                    >
                      <FiX className="h-4 w-4" />
                    </button>
                  </DialogPrimitive.Close>

                  <div
                    onClick={e => e.stopPropagation()}
                    className="relative flex max-h-[90vh] w-full max-w-5xl flex-col overflow-hidden rounded-2xl border border-white/12 bg-zinc-950 shadow-2xl"
                  >
                    <div className="relative flex min-h-[260px] flex-1 items-center justify-center overflow-hidden bg-zinc-950 p-2 sm:p-4">
                      {currentFailed ? (
                        <div className="flex flex-col items-center gap-3 py-12 text-zinc-500">
                          <FiImage className="h-8 w-8 opacity-60" />
                          <span className="text-xs font-light">原图加载失败，请点击下方查看原图</span>
                        </div>
                      ) : (
                        <img
                          key={current.url}
                          src={current.url}
                          alt={current.alt}
                          referrerPolicy="no-referrer"
                          onError={() => setLightboxFailedUrl(current.url)}
                          className="max-h-[75vh] max-w-full rounded-lg object-contain"
                        />
                      )}

                      {count > 1 && (
                        <>
                          <button
                            type="button"
                            onClick={() => step(-1)}
                            aria-label="上一张图片"
                            className="absolute left-3 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full border border-white/15 bg-zinc-950/80 text-zinc-200 backdrop-blur-md transition-colors hover:border-white/30 hover:text-white"
                          >
                            <FiChevronLeft className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => step(1)}
                            aria-label="下一张图片"
                            className="absolute right-3 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full border border-white/15 bg-zinc-950/80 text-zinc-200 backdrop-blur-md transition-colors hover:border-white/30 hover:text-white"
                          >
                            <FiChevronRight className="h-4 w-4" />
                          </button>
                        </>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-3 border-t border-white/[0.08] px-5 py-3 text-xs text-zinc-400">
                      <span className="min-w-0 flex-1 truncate font-light text-zinc-300">
                        {current.alt}
                      </span>
                      <div className="flex shrink-0 items-center gap-2.5">
                        {count > 1 && (
                          <span className="font-mono text-[10px] tabular-nums text-zinc-500">
                            {String(safeIndex + 1).padStart(2, '0')} /{' '}
                            {String(count).padStart(2, '0')}
                          </span>
                        )}
                        <a
                          href={current.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 rounded-lg border border-white/10 px-2.5 py-1 text-zinc-300 transition-colors hover:border-white/25 hover:text-white"
                        >
                          <span>查看原图</span>
                          <FiExternalLink className="h-3 w-3" />
                        </a>
                      </div>
                    </div>
                  </div>
                </motion.div>
              </DialogPrimitive.Content>
            </DialogPrimitive.Portal>
          )}
        </AnimatePresence>
      </DialogPrimitive.Root>
    </>
  )
}
