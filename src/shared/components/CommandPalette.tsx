'use client'

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { AnimatePresence, motion } from 'framer-motion'
import {
  FiCheck,
  FiClock,
  FiCommand,
  FiCornerDownLeft,
  FiDatabase,
  FiFeather,
  FiHome,
  FiLayers,
  FiLock,
  FiMessageSquare,
  FiRefreshCw,
  FiSearch,
  FiUser,
  FiAlertCircle,
} from 'react-icons/fi'
import type { IconType } from 'react-icons'
import { projects } from '@/data/projects'
import { useOwnerSession } from '@/shared/auth/OwnerSessionProvider'
import { EASE_OUT } from '@/shared/motion/motion'

export const OPEN_COMMAND_PALETTE_EVENT = 'pgd:open-command-palette'

export function openCommandPalette() {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new Event(OPEN_COMMAND_PALETTE_EVENT))
  }
}

type CommandGroup = 'pages' | 'projects' | 'ask' | 'owner'

interface CommandItem {
  id: string
  group: CommandGroup
  title: string
  subtitle: string
  keywords: string
  icon: IconType
  badge?: string
  secondaryAction?: {
    label: string
    run: () => void
  }
  run: () => void | Promise<void>
}

const GROUP_LABELS: Record<CommandGroup, string> = {
  pages: '站内页面',
  projects: '作品与模块',
  ask: '向青砚提问',
  owner: '站主控制台',
}

const GROUP_ORDER: CommandGroup[] = ['owner', 'pages', 'projects', 'ask']

interface ToastMessage {
  kind: 'info' | 'success' | 'error'
  text: string
}

export function CommandPalette() {
  const router = useRouter()
  const { isOwner, setIsOwner } = useOwnerSession()

  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')
  const [activeIndex, setActiveIndex] = useState(0)
  const [syncing, setSyncing] = useState(false)
  const [toast, setToast] = useState<ToastMessage | null>(null)

  const inputRef = useRef<HTMLInputElement>(null)
  const itemRefs = useRef<Array<HTMLDivElement | null>>([])

  const closePalette = useCallback(() => {
    setOpen(false)
  }, [])

  const openPalette = useCallback(() => {
    setQuery('')
    setActiveIndex(0)
    setToast(null)
    setOpen(true)
  }, [])

  const togglePalette = useCallback(() => {
    setOpen(prev => {
      if (!prev) {
        setQuery('')
        setActiveIndex(0)
        setToast(null)
      }
      return !prev
    })
  }, [])

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      // 保留 ⌘⇧K / Ctrl+Shift+K 给 NavSidebar 的站主快捷入口，这里严格响应无 Shift 的 ⌘K / Ctrl+K
      if (
        !e.shiftKey &&
        !e.altKey &&
        (e.metaKey || e.ctrlKey) &&
        e.key.toLowerCase() === 'k'
      ) {
        e.preventDefault()
        togglePalette()
      }
    }

    const onOpenEvent = () => openPalette()

    window.addEventListener('keydown', onKeyDown)
    window.addEventListener(OPEN_COMMAND_PALETTE_EVENT, onOpenEvent)
    return () => {
      window.removeEventListener('keydown', onKeyDown)
      window.removeEventListener(OPEN_COMMAND_PALETTE_EVENT, onOpenEvent)
    }
  }, [openPalette, togglePalette])

  useEffect(() => {
    if (!open) return
    const frame = window.requestAnimationFrame(() => {
      inputRef.current?.focus()
    })
    return () => window.cancelAnimationFrame(frame)
  }, [open])

  const navigate = useCallback(
    (href: string) => {
      closePalette()
      router.push(href)
    },
    [closePalette, router]
  )

  const triggerIngestSync = useCallback(async () => {
    if (syncing) return
    setSyncing(true)
    setToast({ kind: 'info', text: '正在触发知识库增量同步…' })
    try {
      const res = await fetch('/api/admin/ingest/sync', { method: 'POST' })
      if (res.status === 401 || res.status === 403) {
        setIsOwner(false)
        setToast({ kind: 'error', text: '站主会话已过期，请重新登录' })
        return
      }
      const json = (await res.json().catch(() => null)) as Record<string, unknown> | null
      if (!res.ok) {
        const msg =
          json && typeof json.error === 'string' ? json.error : `同步失败（${res.status}）`
        setToast({ kind: 'error', text: msg })
        return
      }
      const count =
        json && typeof json.chunks === 'number'
          ? json.chunks
          : json && typeof json.indexed === 'number'
            ? json.indexed
            : null
      setToast({
        kind: 'success',
        text: count !== null ? `知识库同步完成 · 已更新 ${count} 条切片` : '知识库同步已完成',
      })
    } catch {
      setToast({ kind: 'error', text: '无法连接到 Agent 服务，同步失败' })
    } finally {
      setSyncing(false)
    }
  }, [setIsOwner, syncing])

  const allItems = useMemo<CommandItem[]>(() => {
    const pageItems: CommandItem[] = [
      {
        id: 'page-home',
        group: 'pages',
        title: '首页 · Studio',
        subtitle: '返回主站概览与精选入口',
        keywords: 'home 首页 studio index',
        icon: FiHome,
        badge: '/',
        run: () => navigate('/'),
      },
      {
        id: 'page-chat',
        group: 'pages',
        title: '与青砚对话',
        subtitle: '站内数字分身与长期记忆工作台',
        keywords: 'chat ai 青砚 qingyan 聊天 对话',
        icon: FiMessageSquare,
        badge: '/chat',
        run: () => navigate('/chat'),
      },
      {
        id: 'page-projects',
        group: 'pages',
        title: '作品与模块',
        subtitle: '开源器物、实时发版与实习项目',
        keywords: 'projects 作品 项目 开源 modules',
        icon: FiLayers,
        badge: '/projects',
        run: () => navigate('/projects'),
      },
      {
        id: 'page-notes',
        group: 'pages',
        title: '随记 · Notes',
        subtitle: '公开的碎片笔记与工程随想',
        keywords: 'notes memos 随记 笔记 动态',
        icon: FiFeather,
        badge: '/notes',
        run: () => navigate('/notes'),
      },
      {
        id: 'page-experience',
        group: 'pages',
        title: '履历时间线',
        subtitle: '实习经历与校园社区步履',
        keywords: 'experience 经历 履历 实习 timeline',
        icon: FiClock,
        badge: '/experience',
        run: () => navigate('/experience'),
      },
      {
        id: 'page-about',
        group: 'pages',
        title: '关于我 · About',
        subtitle: '个人简介、技术栈与联系方式',
        keywords: 'about 关于 简介 profile contact',
        icon: FiUser,
        badge: '/about',
        run: () => navigate('/about'),
      },
    ]

    const projectItems: CommandItem[] = projects.map(project => ({
      id: `project-${project.id}`,
      group: 'projects',
      title: project.title,
      subtitle: project.subtitle,
      keywords: `${project.title} ${project.subtitle} ${project.tags.join(' ')} ${project.id}${
        project.basedOn?.length
          ? ` 开源二创 二创 ${project.basedOn.map(u => u.name).join(' ')}`
          : ''
      }`,
      icon: FiLayers,
      badge: project.year,
      secondaryAction: {
        label: '问青砚',
        run: () => navigate(`/chat?q=${encodeURIComponent(project.askPrompt)}`),
      },
      run: () => navigate(`/projects?id=${encodeURIComponent(project.id)}`),
    }))

    const askItems: CommandItem[] = projects.map(project => ({
      id: `ask-${project.id}`,
      group: 'ask',
      title: `问青砚：${project.title}`,
      subtitle: project.askPrompt,
      keywords: `问青砚 提问 chat ${project.title} ${project.tags.join(' ')} ${project.askPrompt}`,
      icon: FiMessageSquare,
      run: () => navigate(`/chat?q=${encodeURIComponent(project.askPrompt)}`),
    }))

    // 站主专属动作严格仅在 isOwner === true 时注入，访客侧完全不可见
    const ownerItems: CommandItem[] = isOwner
      ? [
          {
            id: 'owner-admin',
            group: 'owner',
            title: '进入私人控制台',
            subtitle: 'Memos 速记、BeeCount 账务雷达与运行态',
            keywords: 'admin workspace 控制台 后台 私人',
            icon: FiLock,
            badge: '/admin',
            run: () => navigate('/admin'),
          },
          {
            id: 'owner-memories',
            group: 'owner',
            title: '管理青砚记忆库',
            subtitle: '查看、归并、删除或纠错 MemOS 长期记忆',
            keywords: 'memories memos 记忆库 青砚 管理',
            icon: FiDatabase,
            badge: '/admin/memories',
            run: () => navigate('/admin/memories'),
          },
          {
            id: 'owner-quick-memo',
            group: 'owner',
            title: '快速记录一条 Memo',
            subtitle: '直达控制台速记输入框',
            keywords: 'memo 随记 记录 笔记 quick capture',
            icon: FiFeather,
            badge: '#quick-memo',
            run: () => navigate('/admin#quick-memo'),
          },
          {
            id: 'owner-ingest-sync',
            group: 'owner',
            title: '触发知识库同步',
            subtitle: '向青砚 Agent 发起增量知识库索引同步',
            keywords: 'sync ingest rag 知识库 同步 索引',
            icon: FiRefreshCw,
            badge: syncing ? '同步中…' : 'POST',
            run: triggerIngestSync,
          },
        ]
      : []

    return [...ownerItems, ...pageItems, ...projectItems, ...askItems]
  }, [isOwner, navigate, syncing, triggerIngestSync])

  const filteredItems = useMemo(() => {
    const q = query.trim().toLowerCase()
    if (!q) {
      // 未输入关键词时展示站主项（仅 owner）、页面和项目，保持列表清爽；输入关键词后同时展开「向青砚提问」
      return allItems.filter(item => item.group !== 'ask')
    }
    const tokens = q.split(/\s+/).filter(Boolean)
    return allItems.filter(item => {
      const haystack = `${item.title} ${item.subtitle} ${item.keywords}`.toLowerCase()
      return tokens.every(token => haystack.includes(token))
    })
  }, [allItems, query])

  const grouped = useMemo(() => {
    const map = new Map<CommandGroup, CommandItem[]>()
    for (const item of filteredItems) {
      const bucket = map.get(item.group) ?? []
      bucket.push(item)
      map.set(item.group, bucket)
    }

    const orderedGroups: Array<{ group: CommandGroup; items: CommandItem[] }> = []
    for (const group of GROUP_ORDER) {
      const bucket = map.get(group)
      if (bucket && bucket.length > 0) {
        orderedGroups.push({ group, items: bucket })
      }
    }
    return orderedGroups
  }, [filteredItems])

  const flatItems = useMemo(
    () => grouped.flatMap(section => section.items),
    [grouped]
  )

  const safeActiveIndex =
    flatItems.length === 0 ? 0 : Math.min(activeIndex, flatItems.length - 1)

  useEffect(() => {
    if (!open) return
    const activeNode = itemRefs.current[safeActiveIndex]
    activeNode?.scrollIntoView({ block: 'nearest' })
  }, [open, safeActiveIndex])

  const handleDialogKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (e.key === 'Escape') {
      e.preventDefault()
      closePalette()
      return
    }
    if (e.key === 'ArrowDown') {
      e.preventDefault()
      if (flatItems.length > 0) {
        setActiveIndex(prev => (prev + 1) % flatItems.length)
      }
      return
    }
    if (e.key === 'ArrowUp') {
      e.preventDefault()
      if (flatItems.length > 0) {
        setActiveIndex(prev => (prev - 1 + flatItems.length) % flatItems.length)
      }
      return
    }
    if (e.key === 'Enter') {
      const selected = flatItems[safeActiveIndex]
      if (selected) {
        e.preventDefault()
        void selected.run()
      }
    }
  }

  let runningFlatIdx = -1

  return (
    <AnimatePresence>
      {open && (
        <div
          className="fixed inset-0 z-[100] flex items-start justify-center px-4 pt-[12vh] sm:pt-[15vh]"
          onKeyDown={handleDialogKeyDown}
        >
          {/* 背景遮罩 */}
          <motion.div
            aria-hidden="true"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.16, ease: EASE_OUT }}
            onClick={closePalette}
            className="fixed inset-0 bg-black/65 backdrop-blur-sm"
          />

          {/* 对话框主体 */}
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-label="全局命令面板"
            initial={{ opacity: 0, scale: 0.96, y: -8 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.97, y: -6 }}
            transition={{ duration: 0.2, ease: EASE_OUT }}
            className="relative z-10 flex w-full max-w-xl flex-col overflow-hidden rounded-3xl border border-white/12 bg-zinc-950/95 shadow-[0_24px_80px_rgba(0,0,0,0.75)] backdrop-blur-2xl"
          >
            {/* 搜索栏 */}
            <div className="flex items-center gap-3 border-b border-white/[0.07] px-4 py-3.5">
              <FiSearch className="h-4 w-4 shrink-0 text-zinc-500" />
              <input
                ref={inputRef}
                type="text"
                value={query}
                onChange={e => {
                  setQuery(e.target.value)
                  setActiveIndex(0)
                }}
                placeholder="搜索页面、作品、或输入「问青砚」…"
                aria-label="搜索命令或页面"
                className="w-full bg-transparent text-sm text-zinc-100 placeholder:text-zinc-600 focus:outline-none"
              />
              <kbd className="hidden shrink-0 rounded-md border border-white/10 bg-white/[0.04] px-1.5 py-0.5 font-mono text-[10px] text-zinc-500 sm:inline-block">
                ESC
              </kbd>
            </div>

            {/* 内联 Toast 反馈（如触发知识库同步） */}
            {toast && (
              <div
                role="status"
                className={`flex items-center gap-2 border-b border-white/[0.06] px-4 py-2 text-xs ${
                  toast.kind === 'success'
                    ? 'bg-emerald-500/10 text-emerald-300'
                    : toast.kind === 'error'
                      ? 'bg-amber-500/10 text-amber-300'
                      : 'bg-blue-500/10 text-blue-300'
                }`}
              >
                {toast.kind === 'success' ? (
                  <FiCheck className="h-3.5 w-3.5 shrink-0" />
                ) : toast.kind === 'error' ? (
                  <FiAlertCircle className="h-3.5 w-3.5 shrink-0" />
                ) : (
                  <FiRefreshCw className="h-3.5 w-3.5 shrink-0 animate-spin" />
                )}
                <span>{toast.text}</span>
              </div>
            )}

            {/* 命令列表 */}
            <div
              role="listbox"
              aria-label="匹配命令"
              className="custom-scrollbar max-h-[54vh] overflow-y-auto px-2 py-2.5"
            >
              {grouped.length === 0 ? (
                <div className="px-4 py-10 text-center">
                  <p className="text-xs font-light text-zinc-500">
                    未找到与「{query.trim()}」匹配的导航或作品
                  </p>
                  <button
                    type="button"
                    onClick={() => navigate(`/chat?q=${encodeURIComponent(query.trim())}`)}
                    className="mt-3 inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-white/[0.04] px-3.5 py-1.5 text-xs text-zinc-200 transition-colors hover:border-white/25 hover:bg-white/[0.08]"
                  >
                    <FiMessageSquare className="h-3.5 w-3.5" />
                    <span>直接向青砚提问</span>
                  </button>
                </div>
              ) : (
                <div className="space-y-3">
                  {grouped.map(section => (
                    <div key={section.group}>
                      <p className="px-3 pb-1.5 font-mono text-[10px] uppercase tracking-[0.2em] text-zinc-600">
                        {GROUP_LABELS[section.group]}
                      </p>
                      <div className="space-y-0.5">
                        {section.items.map(item => {
                          runningFlatIdx += 1
                          const itemIdx = runningFlatIdx
                          const isActive = itemIdx === safeActiveIndex
                          const Icon = item.icon

                          return (
                            <div
                              key={item.id}
                              ref={el => {
                                itemRefs.current[itemIdx] = el
                              }}
                              role="option"
                              aria-selected={isActive}
                              onMouseEnter={() => setActiveIndex(itemIdx)}
                              onClick={() => void item.run()}
                              className={`flex cursor-pointer items-center justify-between gap-3 rounded-2xl px-3 py-2.5 transition-colors ${
                                isActive
                                  ? 'bg-white/[0.08] text-white'
                                  : 'text-zinc-300 hover:bg-white/[0.04]'
                              }`}
                            >
                              <div className="flex min-w-0 items-center gap-3">
                                <div
                                  className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border ${
                                    item.group === 'owner'
                                      ? 'border-emerald-500/25 bg-emerald-500/10 text-emerald-400'
                                      : isActive
                                        ? 'border-white/15 bg-white/10 text-white'
                                        : 'border-white/[0.06] bg-white/[0.03] text-zinc-400'
                                  }`}
                                >
                                  <Icon
                                    className={`h-3.5 w-3.5 ${
                                      item.id === 'owner-ingest-sync' && syncing
                                        ? 'animate-spin'
                                        : ''
                                    }`}
                                  />
                                </div>
                                <div className="min-w-0">
                                  <p className="truncate text-xs font-medium tracking-wide">
                                    {item.title}
                                  </p>
                                  <p className="truncate text-[11px] font-light text-zinc-500">
                                    {item.subtitle}
                                  </p>
                                </div>
                              </div>

                              <div className="flex shrink-0 items-center gap-2">
                                {item.secondaryAction && (
                                  <button
                                    type="button"
                                    onClick={e => {
                                      e.stopPropagation()
                                      item.secondaryAction?.run()
                                    }}
                                    className="rounded-full border border-white/10 bg-white/[0.04] px-2.5 py-0.5 text-[10px] text-zinc-300 transition-colors hover:border-white/25 hover:bg-white/[0.1] hover:text-white"
                                  >
                                    {item.secondaryAction.label}
                                  </button>
                                )}
                                {item.badge && (
                                  <span className="hidden font-mono text-[10px] text-zinc-600 sm:inline">
                                    {item.badge}
                                  </span>
                                )}
                              </div>
                            </div>
                          )
                        })}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* 底部操作提示 */}
            <div className="flex items-center justify-between border-t border-white/[0.06] bg-zinc-950/80 px-4 py-2 text-[10px] font-mono text-zinc-600">
              <div className="flex items-center gap-3">
                <span className="inline-flex items-center gap-1">
                  <kbd className="rounded border border-white/10 px-1 py-0.5 text-zinc-500">↑↓</kbd>
                  选择
                </span>
                <span className="inline-flex items-center gap-1">
                  <FiCornerDownLeft className="h-2.5 w-2.5" />
                  确认
                </span>
              </div>
              <span className="inline-flex items-center gap-1 text-zinc-500">
                <FiCommand className="h-2.5 w-2.5" />K
              </span>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  )
}
