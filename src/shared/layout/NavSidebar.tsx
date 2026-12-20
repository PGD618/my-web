'use client'

import Link from 'next/link'
import { useEffect, useRef, useState } from 'react'
import { usePathname, useRouter } from 'next/navigation'
import { LayoutGroup, motion } from 'framer-motion'
import {
  FiHome,
  FiLayers,
  FiUser,
  FiClock,
  FiMessageSquare,
  FiFeather,
  FiSearch,
} from 'react-icons/fi'
import type { IconType } from 'react-icons'
import { useOwnerSession } from '@/shared/auth/OwnerSessionProvider'
import { openCommandPalette } from '@/shared/components/CommandPalette'
import { NowPlayingBadge } from '@/shared/components/NowPlayingBadge'
import { SPRING_SNAPPY } from '@/shared/motion/motion'

const EASTER_EGG_CLICKS = 5
const EASTER_EGG_WINDOW_MS = 1500
const MOBILE_LONG_PRESS_MS = 650

const navItems = [
  { href: '/', icon: FiHome, label: 'Home' },
  { href: '/chat', icon: FiMessageSquare, label: '青砚' },
  { href: '/projects', icon: FiLayers, label: 'Projects' },
  { href: '/notes', icon: FiFeather, label: '随记' },
  { href: '/experience', icon: FiClock, label: 'Experience' },
  { href: '/about', icon: FiUser, label: 'About' },
]

function matchesPath(pathname: string, href: string): boolean {
  if (href === '/') return pathname === '/'
  return pathname === href || pathname.startsWith(`${href}/`)
}

function NavIcon({
  href,
  icon: Icon,
  label,
  active,
}: {
  href: string
  icon: IconType
  label: string
  active: boolean
}) {
  const [show, setShow] = useState(false)

  return (
    <Link
      href={href}
      aria-label={label}
      aria-current={active ? 'page' : undefined}
      onMouseEnter={() => setShow(true)}
      onMouseLeave={() => setShow(false)}
      className={`relative flex h-10 w-10 items-center justify-center rounded-xl transition-colors duration-300 ${
        active
          ? 'text-white'
          : 'text-zinc-500 hover:bg-white/[0.03] hover:text-zinc-200'
      }`}
    >
      {active && (
        <motion.span
          layoutId="desktop-nav-pill"
          transition={SPRING_SNAPPY}
          aria-hidden="true"
          className="absolute inset-0 rounded-xl bg-white/[0.07] shadow-[inset_0_1px_0_rgba(255,255,255,0.1)]"
        />
      )}
      {active && (
        <motion.span
          layoutId="desktop-nav-indicator"
          transition={SPRING_SNAPPY}
          aria-hidden="true"
          className="absolute -left-[13px] top-1/2 h-5 w-0.5 -translate-y-1/2 rounded-full bg-white shadow-[0_0_8px_rgba(255,255,255,0.6)]"
        />
      )}
      <Icon className="relative z-10" size="1.25rem" />
      <div
        className={`
          absolute left-full ml-3.5 px-3 py-1.5 rounded-lg
          bg-zinc-900/95 border border-white/10 backdrop-blur-lg
          text-[11px] font-medium text-zinc-200 whitespace-nowrap
          transition-all duration-200 ease-out pointer-events-none z-50
          ${show ? 'opacity-100 translate-x-0' : 'opacity-0 -translate-x-1'}
        `}
      >
        {label}
        <div className="absolute right-full top-1/2 -translate-y-1/2 w-0 h-0 border-y-4 border-y-transparent border-r-4 border-r-zinc-900/95" />
      </div>
    </Link>
  )
}

function MobileNavItem({
  href,
  icon: Icon,
  label,
  active,
  enableOwnerTrigger,
  onOwnerTrigger,
}: {
  href: string
  icon: IconType
  label: string
  active: boolean
  enableOwnerTrigger?: boolean
  onOwnerTrigger?: () => void
}) {
  const tapTimesRef = useRef<number[]>([])
  const pressTimerRef = useRef<number | null>(null)
  const pressOriginRef = useRef<{ x: number; y: number } | null>(null)
  const triggeredLongPressRef = useRef(false)

  const clearLongPress = () => {
    if (pressTimerRef.current !== null) {
      window.clearTimeout(pressTimerRef.current)
      pressTimerRef.current = null
    }
    pressOriginRef.current = null
  }

  useEffect(() => clearLongPress, [])

  const handlePointerDown = (e: React.PointerEvent<HTMLAnchorElement>) => {
    if (!enableOwnerTrigger || !onOwnerTrigger) return
    triggeredLongPressRef.current = false
    pressOriginRef.current = { x: e.clientX, y: e.clientY }
    pressTimerRef.current = window.setTimeout(() => {
      pressTimerRef.current = null
      triggeredLongPressRef.current = true
      onOwnerTrigger()
    }, MOBILE_LONG_PRESS_MS)
  }

  const handlePointerMove = (e: React.PointerEvent<HTMLAnchorElement>) => {
    if (!pressOriginRef.current) return
    const dx = Math.abs(e.clientX - pressOriginRef.current.x)
    const dy = Math.abs(e.clientY - pressOriginRef.current.y)
    if (dx > 10 || dy > 10) {
      clearLongPress()
    }
  }

  const handleClick = (e: React.MouseEvent<HTMLAnchorElement>) => {
    if (triggeredLongPressRef.current) {
      e.preventDefault()
      triggeredLongPressRef.current = false
      return
    }
    // 已在当前页时连续快点 5 次底部当前激活图标也可唤醒站主入口，不触发任何视觉噪音
    if (active && onOwnerTrigger) {
      const now = Date.now()
      tapTimesRef.current = [...tapTimesRef.current, now].filter(
        t => now - t <= EASTER_EGG_WINDOW_MS
      )
      if (tapTimesRef.current.length >= EASTER_EGG_CLICKS) {
        e.preventDefault()
        tapTimesRef.current = []
        onOwnerTrigger()
      }
    }
  }

  return (
    <Link
      href={href}
      aria-current={active ? 'page' : undefined}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={clearLongPress}
      onPointerCancel={clearLongPress}
      onPointerLeave={clearLongPress}
      onContextMenu={enableOwnerTrigger ? e => e.preventDefault() : undefined}
      onClick={handleClick}
      className={`relative flex flex-col items-center justify-center gap-0.5 py-1.5 px-2 select-none transition-colors ${
        active ? 'text-white' : 'text-zinc-500 active:text-zinc-300'
      }`}
    >
      {active && (
        <motion.span
          layoutId="mobile-nav-indicator"
          transition={SPRING_SNAPPY}
          aria-hidden="true"
          className="absolute top-0 left-1/2 h-[1.5px] w-5 -translate-x-1/2 rounded-full bg-white/85"
        />
      )}
      <Icon size={18} />
      <span className="text-[9px] font-medium tracking-wide">{label}</span>
    </Link>
  )
}

function CommandPaletteTrigger() {
  const [show, setShow] = useState(false)

  return (
    <button
      type="button"
      onClick={openCommandPalette}
      aria-label="打开命令面板 (⌘K)"
      onMouseEnter={() => setShow(true)}
      onMouseLeave={() => setShow(false)}
      className="relative flex h-9 w-9 items-center justify-center rounded-xl text-zinc-500 transition-colors duration-300 hover:bg-white/[0.04] hover:text-zinc-200"
    >
      <FiSearch className="h-[17px] w-[17px]" />
      <div
        className={`
          absolute left-full ml-3.5 px-3 py-1.5 rounded-lg
          bg-zinc-900/95 border border-white/10 backdrop-blur-lg
          text-[11px] font-medium text-zinc-200 whitespace-nowrap
          inline-flex items-center gap-2
          transition-all duration-200 ease-out pointer-events-none z-50
          ${show ? 'opacity-100 translate-x-0' : 'opacity-0 -translate-x-1'}
        `}
      >
        <span>快捷搜索</span>
        <kbd className="rounded border border-white/10 bg-white/[0.05] px-1.5 py-0.5 font-mono text-[9px] text-zinc-400">
          ⌘K
        </kbd>
        <div className="absolute right-full top-1/2 -translate-y-1/2 w-0 h-0 border-y-4 border-y-transparent border-r-4 border-r-zinc-900/95" />
      </div>
    </button>
  )
}

function OwnerWorkspaceDot({ active }: { active: boolean }) {
  const [show, setShow] = useState(false)

  return (
    <Link
      href="/admin"
      aria-label="Private Workspace"
      aria-current={active ? 'page' : undefined}
      onMouseEnter={() => setShow(true)}
      onMouseLeave={() => setShow(false)}
      className="group relative flex h-8 w-8 items-center justify-center rounded-xl transition-colors hover:bg-white/[0.04]"
    >
      <span
        className={`h-1.5 w-1.5 rounded-full transition-all duration-300 ${
          active
            ? 'bg-emerald-400 shadow-[0_0_12px_rgba(52,211,153,0.95)] scale-125'
            : 'bg-emerald-400/70 shadow-[0_0_8px_rgba(52,211,153,0.55)] group-hover:bg-emerald-300 group-hover:scale-125'
        }`}
      />
      <div
        className={`
          absolute left-full ml-3.5 px-3 py-1.5 rounded-lg
          bg-zinc-900/95 border border-white/10 backdrop-blur-lg
          text-[10px] font-mono uppercase tracking-[0.16em] text-zinc-300 whitespace-nowrap
          transition-all duration-200 ease-out pointer-events-none z-50
          ${show ? 'opacity-100 translate-x-0' : 'opacity-0 -translate-x-1'}
        `}
      >
        Workspace
        <div className="absolute right-full top-1/2 -translate-y-1/2 w-0 h-0 border-y-4 border-y-transparent border-r-4 border-r-zinc-900/95" />
      </div>
    </Link>
  )
}

function LogoEasterEgg({ isOwner }: { isOwner: boolean }) {
  const router = useRouter()
  const clickTimes = useRef<number[]>([])

  const handleClick = () => {
    const now = Date.now()
    clickTimes.current = [...clickTimes.current, now].filter(
      t => now - t <= EASTER_EGG_WINDOW_MS
    )

    if (clickTimes.current.length >= EASTER_EGG_CLICKS) {
      clickTimes.current = []
      router.push(isOwner ? '/admin' : '/admin/login')
    }
  }

  return (
    <button
      type="button"
      onClick={handleClick}
      aria-label="PGD618"
      className="mb-12 flex h-8 w-8 items-center justify-center rounded-xl bg-white text-sm font-black text-black shadow-[0_2px_12px_rgba(255,255,255,0.15)] transition-transform active:scale-95 select-none"
    >
      P
    </button>
  )
}

export function NavSidebar() {
  const pathname = usePathname()
  const router = useRouter()
  const { isOwner } = useOwnerSession()

  // 键盘快捷键 ⌘⇧K / Ctrl+Shift+K 快捷进入私人控制台（或登录页）
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.shiftKey && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        router.push(isOwner ? '/admin' : '/admin/login')
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [isOwner, router])

  const openOwnerPortal = () => {
    router.push(isOwner ? '/admin' : '/admin/login')
  }

  const isActive = (href: string) => matchesPath(pathname, href)
  const isAdminActive = matchesPath(pathname, '/admin')

  return (
    <>
      {/* Desktop: left sidebar */}
      <LayoutGroup id="desktop-nav">
        <nav
          aria-label="主导航"
          className="hidden md:flex w-[68px] h-full border-r border-white/[0.06] bg-black/30 backdrop-blur-md flex-col items-center py-7 z-50 shrink-0"
        >
          <LogoEasterEgg isOwner={isOwner} />
          <div className="flex-1 flex flex-col items-center gap-3.5">
            {navItems.slice(0, 5).map(item => (
              <NavIcon key={item.href} {...item} active={isActive(item.href)} />
            ))}
          </div>
          <div className="flex flex-col items-center gap-2.5 pb-2">
            <CommandPaletteTrigger />
            <NavIcon {...navItems[5]} active={isActive(navItems[5].href)} />
            <NowPlayingBadge />
            {isOwner && <OwnerWorkspaceDot active={isAdminActive} />}
          </div>
        </nav>
      </LayoutGroup>

      {/* Mobile: bottom navigation（支持长按 Home 或连点 5 次当前激活项静默唤起站主入口） */}
      <LayoutGroup id="mobile-nav">
        <nav
          aria-label="移动端主导航"
          className="md:hidden fixed bottom-0 left-0 right-0 z-50 flex items-center justify-around bg-zinc-950/95 border-t border-white/[0.06] backdrop-blur-lg px-1.5 pb-[env(safe-area-inset-bottom)]"
        >
          {navItems.map(item => (
            <MobileNavItem
              key={item.href}
              {...item}
              active={isActive(item.href)}
              enableOwnerTrigger={item.href === '/'}
              onOwnerTrigger={openOwnerPortal}
            />
          ))}
          <button
            type="button"
            onClick={openCommandPalette}
            aria-label="打开命令面板"
            className="flex flex-col items-center justify-center gap-0.5 py-1.5 px-2 text-zinc-500 active:text-zinc-200"
          >
            <FiSearch size={17} />
            <span className="text-[9px] font-medium tracking-wide">搜索</span>
          </button>
          {isOwner && (
            <Link
              href="/admin"
              aria-label="Private Workspace"
              aria-current={isAdminActive ? 'page' : undefined}
              className="flex h-10 w-8 items-center justify-center"
            >
              <span
                className={`h-1.5 w-1.5 rounded-full ${
                  isAdminActive
                    ? 'bg-emerald-400 shadow-[0_0_10px_rgba(52,211,153,0.95)]'
                    : 'bg-emerald-400/75 shadow-[0_0_8px_rgba(52,211,153,0.5)]'
                }`}
              />
            </Link>
          )}
        </nav>
      </LayoutGroup>
    </>
  )
}
