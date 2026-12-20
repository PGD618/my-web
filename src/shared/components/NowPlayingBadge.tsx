'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { motion } from 'framer-motion'
import type { NowPlayingPublicView } from '@/server/nowPlayingStore'

const POLL_INTERVAL_MS = 45_000

/**
 * 极克制的「正在聆听」状态徽章（对接金丝楠音乐）：
 * 仅当站主本机正在播放且未超时（15 分钟内）时悄然浮现；离线或暂停时完全不占空间。
 */
export function NowPlayingBadge() {
  const [data, setData] = useState<NowPlayingPublicView | null>(null)
  const [hovered, setHovered] = useState(false)
  const lastFetchedAtRef = useRef(0)

  const fetchNowPlaying = useCallback(async () => {
    lastFetchedAtRef.current = Date.now()
    try {
      const res = await fetch('/api/music/now-playing', { cache: 'no-store' })
      if (!res.ok) return
      const payload = (await res.json()) as NowPlayingPublicView
      setData(payload)
    } catch {
      // 静默忽略网络抖动，不影响主站体验
    }
  }, [])

  useEffect(() => {
    let active = true

    const pollIfVisible = () => {
      if (!active) return
      if (typeof document !== 'undefined' && document.visibilityState !== 'visible') return
      void fetchNowPlaying()
    }

    // 挂载后延迟微任务拉取首帧，规避同步 setState
    const initialTimer = window.setTimeout(pollIfVisible, 0)
    const intervalId = window.setInterval(pollIfVisible, POLL_INTERVAL_MS)

    const onVisibilityChange = () => {
      if (
        document.visibilityState === 'visible' &&
        Date.now() - lastFetchedAtRef.current >= POLL_INTERVAL_MS
      ) {
        void fetchNowPlaying()
      }
    }
    document.addEventListener('visibilitychange', onVisibilityChange)

    return () => {
      active = false
      window.clearTimeout(initialTimer)
      window.clearInterval(intervalId)
      document.removeEventListener('visibilitychange', onVisibilityChange)
    }
  }, [fetchNowPlaying])

  if (!data?.isPlaying || !data.track) {
    return null
  }

  const { track } = data

  return (
    <div
      className="relative"
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      onFocus={() => setHovered(true)}
      onBlur={() => setHovered(false)}
    >
      <Link
        href="/projects?id=golden-nanmu-music"
        aria-label={`正在聆听：${track.title}${track.artist ? ` - ${track.artist}` : ''}`}
        className="flex h-9 w-9 items-center justify-center rounded-xl border border-amber-400/20 bg-amber-500/[0.08] text-amber-300 transition-colors hover:border-amber-400/40 hover:bg-amber-500/15"
      >
        <span className="flex h-3.5 items-end gap-[2px]" aria-hidden="true">
          {[0, 1, 2].map(bar => (
            <motion.span
              key={bar}
              className="w-[2px] rounded-full bg-amber-400"
              animate={{ height: ['28%', '100%', '45%', '85%', '28%'] }}
              transition={{
                duration: 1.15,
                repeat: Infinity,
                delay: bar * 0.2,
                ease: 'easeInOut',
              }}
            />
          ))}
        </span>
      </Link>

      {/* 悬浮玻璃信息卡 */}
      <div
        className={`pointer-events-none absolute bottom-0 left-full z-50 ml-3.5 w-60 rounded-2xl border border-white/12 bg-zinc-900/95 p-3.5 shadow-2xl backdrop-blur-xl transition-all duration-200 ease-out ${
          hovered ? 'translate-x-0 opacity-100' : '-translate-x-1.5 opacity-0'
        }`}
      >
        <div className="flex items-center justify-between gap-2">
          <span className="font-mono text-[9px] uppercase tracking-[0.2em] text-amber-400/90">
            Now Playing
          </span>
          {track.audioBadge && (
            <span
              className={`rounded-full border px-1.5 py-0.5 font-mono text-[9px] tracking-wider ${
                track.isHiRes
                  ? 'border-amber-400/35 bg-amber-500/15 text-amber-300'
                  : track.isLossless
                    ? 'border-emerald-400/30 bg-emerald-500/10 text-emerald-300'
                    : 'border-white/10 bg-white/[0.04] text-zinc-400'
              }`}
            >
              {track.audioBadge}
            </span>
          )}
        </div>

        <p className="mt-1.5 truncate text-xs font-medium text-zinc-100">
          {track.title}
        </p>
        {(track.artist || track.album) && (
          <p className="mt-0.5 truncate text-[11px] font-light text-zinc-400">
            {[track.artist, track.album].filter(Boolean).join(' · ')}
          </p>
        )}
        {track.specText && (
          <p className="mt-1.5 font-mono text-[10px] text-zinc-500">
            {track.specText}
          </p>
        )}
      </div>
    </div>
  )
}
