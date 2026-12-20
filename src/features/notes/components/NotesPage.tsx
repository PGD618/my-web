'use client'

import { useMemo, useState } from 'react'
import Link from 'next/link'
import { motion } from 'framer-motion'
import {
  FiArrowRight,
  FiFeather,
  FiHash,
  FiMapPin,
  FiMessageSquare,
  FiSearch,
  FiX,
} from 'react-icons/fi'
import {
  EASE_OUT,
  fadeUpItem,
  maskRiseItem,
  slideInXItem,
  staggerContainer,
} from '@/shared/motion/motion'
import { PageGlow } from '@/shared/ui/PageGlow'
import { SpotlightCard } from '@/shared/ui/SpotlightCard'
import { formatMemosTimestamp } from '@/shared/date/formatMemosTime'
import { MarkdownContent } from '@/features/ai-pet/components/MarkdownContent'
import { NoteImageGallery } from '@/features/notes/components/NoteImageGallery'
import type { PublicMemoItem } from '@/server/publicMemos'

const containerVariants = staggerContainer({ stagger: 0.075, delay: 0.12 })
const itemVariants = fadeUpItem({ offset: 14, duration: 0.5 })
const cardVariants = slideInXItem({ offset: -14, duration: 0.52 })
const titleMask = maskRiseItem({ delay: 0.06, duration: 0.65 })

function formatNoteTime(raw: string | null): { date: string; time: string } {
  const parsed = formatMemosTimestamp(raw)
  if (!parsed) return { date: '未标注日期', time: '' }
  return { date: parsed.dateLabel, time: parsed.timeLabel }
}

export function NotesPage({
  configured,
  items,
}: {
  configured: boolean
  items: PublicMemoItem[]
}) {
  const [query, setQuery] = useState('')
  const [activeTag, setActiveTag] = useState<string | null>(null)

  const allTags = useMemo(() => {
    const counts = new Map<string, number>()
    for (const item of items) {
      for (const tag of item.tags) {
        counts.set(tag, (counts.get(tag) ?? 0) + 1)
      }
    }
    return Array.from(counts.entries())
      .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
      .slice(0, 12)
      .map(([tag, count]) => ({ tag, count }))
  }, [items])

  const filteredItems = useMemo(() => {
    const q = query.trim().toLowerCase()
    return items.filter(item => {
      if (activeTag && !item.tags.includes(activeTag)) {
        return false
      }
      if (!q) return true
      if (item.content.toLowerCase().includes(q)) return true
      if (item.location?.toLowerCase().includes(q)) return true
      return item.tags.some(t => t.toLowerCase().includes(q))
    })
  }, [items, activeTag, query])

  const hasContent = configured && items.length > 0

  return (
    <div className="custom-scrollbar relative h-full overflow-x-hidden overflow-y-auto bg-zinc-950">
      <PageGlow variant="notes" />
      <div
        aria-hidden="true"
        className="studio-grid pointer-events-none fixed inset-0 z-0 opacity-40 [mask-image:radial-gradient(ellipse_at_top,black_30%,transparent_80%)]"
      />

      <motion.div
        variants={containerVariants}
        initial="hidden"
        animate="show"
        className="relative z-10 mx-auto max-w-260 space-y-10 px-6 py-[8vh] md:px-[5vw]"
      >
        {/* ═══ Header ═══ */}
        <motion.section variants={itemVariants} className="space-y-6">
          <div className="inline-flex items-center gap-2 rounded-full border border-white/[0.08] bg-white/[0.04] px-3 py-1 font-mono text-[10px] uppercase tracking-[0.2em] text-zinc-400">
            <FiFeather className="text-emerald-400" />
            Public Notes · 随记
          </div>

          <div className="flex flex-col gap-5 md:flex-row md:items-end md:justify-between">
            <div>
              <h1 className="overflow-hidden pb-1 font-serif text-4xl font-semibold leading-[1.18] tracking-[0.02em] text-white md:text-5xl">
                <motion.span variants={titleMask} className="block">
                  片羽<span className="font-medium text-zinc-500">随记</span>
                </motion.span>
              </h1>
              <p className="mt-3 max-w-xl text-sm font-light leading-relaxed tracking-wide text-zinc-400 sm:text-base">
                日常开发里的短思考、器物迭代记录与偶尔翻出的只言片语，仅同步标记为公开的片段。
              </p>
            </div>

            {hasContent && (
              <div className="inline-flex items-center gap-3 self-start rounded-2xl border border-white/[0.07] bg-zinc-900/45 px-4 py-2 font-mono text-[11px] text-zinc-400 backdrop-blur-md md:self-auto">
                <span className="tabular-nums text-zinc-200">{items.length} 条公开随记</span>
                {allTags.length > 0 && (
                  <>
                    <span className="h-3 w-px bg-white/10" />
                    <span className="tabular-nums">{allTags.length} 个标签</span>
                  </>
                )}
              </div>
            )}
          </div>
        </motion.section>

        {/* ═══ Filter Bar ═══ */}
        {hasContent && (
          <motion.section variants={itemVariants} className="space-y-3.5">
            <div className="relative max-w-md">
              <FiSearch className="pointer-events-none absolute left-3.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-zinc-500" />
              <input
                type="search"
                value={query}
                onChange={e => setQuery(e.target.value)}
                placeholder="搜索随记内容、地点或标签…"
                aria-label="搜索随记"
                className="w-full rounded-2xl border border-white/[0.08] bg-zinc-900/55 py-2.5 pl-9 pr-9 text-xs text-zinc-100 placeholder:text-zinc-600 backdrop-blur-md transition-colors focus:border-white/20 focus:outline-none"
              />
              {query && (
                <button
                  type="button"
                  onClick={() => setQuery('')}
                  aria-label="清空搜索"
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-zinc-500 transition-colors hover:text-zinc-200"
                >
                  <FiX className="h-3.5 w-3.5" />
                </button>
              )}
            </div>

            {allTags.length > 0 && (
              <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="按标签筛选">
                <button
                  type="button"
                  onClick={() => setActiveTag(null)}
                  className={`rounded-full border px-3 py-1 text-[11px] transition-colors ${
                    activeTag === null
                      ? 'border-emerald-400/35 bg-emerald-500/15 text-emerald-200'
                      : 'border-white/[0.07] bg-white/[0.02] text-zinc-400 hover:border-white/15 hover:text-zinc-200'
                  }`}
                >
                  全部
                </button>
                {allTags.map(({ tag, count }) => {
                  const selected = activeTag === tag
                  return (
                    <button
                      key={tag}
                      type="button"
                      onClick={() => setActiveTag(selected ? null : tag)}
                      className={`inline-flex items-center gap-1 rounded-full border px-3 py-1 text-[11px] transition-colors ${
                        selected
                          ? 'border-emerald-400/35 bg-emerald-500/15 text-emerald-200'
                          : 'border-white/[0.07] bg-white/[0.02] text-zinc-400 hover:border-white/15 hover:text-zinc-200'
                      }`}
                    >
                      <FiHash className="h-2.5 w-2.5 opacity-60" />
                      <span>{tag}</span>
                      <span className="font-mono text-[10px] tabular-nums opacity-50">
                        {count}
                      </span>
                    </button>
                  )
                })}
              </div>
            )}
          </motion.section>
        )}

        {/* ═══ Timeline / Empty State ═══ */}
        {!hasContent ? (
          <motion.section variants={itemVariants}>
            <SpotlightCard
              glowColor="rgba(16, 185, 129, 0.08)"
              className="rounded-[28px] border border-white/[0.07] bg-zinc-900/40 p-10 text-center backdrop-blur-xl"
            >
              <div className="mx-auto mb-5 flex h-12 w-12 items-center justify-center rounded-2xl border border-white/10 bg-white/[0.04] text-zinc-400">
                <FiFeather className="h-5 w-5" />
              </div>
              <h2 className="font-serif text-xl font-semibold text-zinc-100">
                静候落笔
              </h2>
              <p className="mx-auto mt-2.5 max-w-md text-xs font-light leading-relaxed text-zinc-500">
                {configured
                  ? '目前还没有公开展示的随记片段，新的公开记录会自动汇聚到这里。'
                  : '公开随记源暂未接入或正在维护中，稍后再来看看，或者先逛逛作品与青砚对话。'}
              </p>
              <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
                <Link
                  href="/projects"
                  className="inline-flex items-center gap-1.5 rounded-full border border-white/12 bg-white/[0.04] px-4 py-2 text-xs text-zinc-200 transition-colors hover:border-white/25 hover:bg-white/[0.08]"
                >
                  <span>浏览作品</span>
                  <FiArrowRight className="h-3.5 w-3.5" />
                </Link>
                <Link
                  href="/chat"
                  className="inline-flex items-center gap-1.5 rounded-full border border-white/[0.08] bg-transparent px-4 py-2 text-xs text-zinc-400 transition-colors hover:border-white/20 hover:text-zinc-200"
                >
                  <FiMessageSquare className="h-3.5 w-3.5" />
                  <span>与青砚聊聊</span>
                </Link>
              </div>
            </SpotlightCard>
          </motion.section>
        ) : filteredItems.length === 0 ? (
          <motion.section variants={itemVariants}>
            <div className="rounded-[28px] border border-white/[0.06] bg-zinc-900/35 px-6 py-12 text-center">
              <p className="text-sm font-light text-zinc-400">没有匹配当前筛选条件的随记</p>
              <button
                type="button"
                onClick={() => {
                  setQuery('')
                  setActiveTag(null)
                }}
                className="mt-4 rounded-full border border-white/10 bg-white/[0.03] px-3.5 py-1.5 text-xs text-zinc-300 transition-colors hover:border-white/20 hover:text-white"
              >
                重置筛选
              </button>
            </div>
          </motion.section>
        ) : (
          <section className="relative">
            <motion.div
              aria-hidden="true"
              initial={{ scaleY: 0, opacity: 0.35 }}
              animate={{ scaleY: 1, opacity: 1 }}
              transition={{ duration: 0.85, delay: 0.08, ease: EASE_OUT }}
              className="absolute bottom-3 left-[13px] top-3 w-px origin-top bg-linear-to-b from-emerald-400/30 via-white/10 to-transparent md:left-[17px]"
            />

            <div className="space-y-5">
              {filteredItems.map((note, idx) => {
                const { date, time } = formatNoteTime(note.createTime)
                return (
                  <motion.article
                    key={note.id}
                    variants={cardVariants}
                    className="relative pl-10 md:pl-12"
                  >
                    <motion.div
                      aria-hidden="true"
                      initial={{ scale: 0, opacity: 0 }}
                      animate={{ scale: 1, opacity: 1 }}
                      transition={{
                        duration: 0.32,
                        delay: 0.16 + Math.min(idx, 6) * 0.06,
                        ease: EASE_OUT,
                      }}
                      className="absolute left-[7px] top-7 z-10 flex h-3.5 w-3.5 items-center justify-center rounded-full border border-white/15 bg-zinc-950 ring-4 ring-zinc-950 md:left-[11px]"
                    >
                      <span
                        className={`h-1.5 w-1.5 rounded-full bg-emerald-400 ${
                          idx === 0 ? 'shadow-[0_0_8px_rgba(52,211,153,0.9)]' : 'opacity-70'
                        }`}
                      />
                    </motion.div>

                    <SpotlightCard
                      glowColor="rgba(16, 185, 129, 0.08)"
                      className="rounded-[24px] border border-white/[0.07] bg-zinc-900/40 p-6 backdrop-blur-xl transition-all duration-300 hover:border-white/15 hover:bg-zinc-900/65"
                    >
                      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                        <span className="font-mono text-[11px] tabular-nums text-zinc-400">
                          {date}
                          {time && <span className="ml-2 text-zinc-600">{time}</span>}
                        </span>
                        <span className="font-mono text-[10px] uppercase tracking-[0.18em] text-emerald-400/70">
                          Public
                        </span>
                      </div>

                      {note.content && (
                        <MarkdownContent
                          content={note.content}
                          className="space-y-2.5 text-[14px] font-light leading-[1.85] tracking-[0.01em] text-zinc-200 wrap-break-words"
                        />
                      )}

                      {note.images.length > 0 && <NoteImageGallery images={note.images} />}

                      {(note.location || note.tags.length > 0) && (
                        <div className="mt-4 flex flex-col gap-2.5 border-t border-white/[0.05] pt-3">
                          {note.location && (
                            <div className="flex items-start gap-1.5 text-[11px] font-light leading-relaxed text-zinc-500">
                              <FiMapPin
                                aria-hidden="true"
                                className="mt-[3px] h-3 w-3 shrink-0 text-emerald-400/70"
                              />
                              <span className="break-words">{note.location}</span>
                            </div>
                          )}

                          {note.tags.length > 0 && (
                            <div className="flex flex-wrap items-center gap-1.5">
                              {note.tags.map(tag => (
                                <button
                                  key={tag}
                                  type="button"
                                  onClick={() => setActiveTag(activeTag === tag ? null : tag)}
                                  className={`inline-flex items-center gap-0.5 rounded-full border px-2.5 py-0.5 text-[11px] transition-colors ${
                                    activeTag === tag
                                      ? 'border-emerald-400/35 bg-emerald-500/15 text-emerald-200'
                                      : 'border-white/[0.06] bg-white/[0.03] text-zinc-400 hover:border-white/15 hover:text-zinc-200'
                                  }`}
                                >
                                  <FiHash className="h-2.5 w-2.5 opacity-60" />
                                  {tag}
                                </button>
                              ))}
                            </div>
                          )}
                        </div>
                      )}
                    </SpotlightCard>
                  </motion.article>
                )
              })}
            </div>
          </section>
        )}
      </motion.div>
    </div>
  )
}
