'use client'

import { memo, useEffect, useState } from 'react'
import Image from 'next/image'
import Link from 'next/link'
import { motion } from 'framer-motion'
import {
  FiArrowUpRight,
  FiCheck,
  FiClock,
  FiCompass,
  FiCopy,
  FiFeather,
  FiHome,
  FiLayers,
  FiMessageSquare,
  FiRefreshCw,
  FiUser,
} from 'react-icons/fi'
import type { IconType } from 'react-icons'
import { getProjectById, type Project } from '@/data/projects'
import {
  extractBasePublicRoutePath,
  sanitizeNavigationItems,
  type PublicRoutePath,
} from '@/data/siteRoutes'
import { ProjectStatusDot } from '@/features/projects/components/ProjectBadge'
import { EASE_OUT } from '@/shared/motion/motion'
import { MarkdownContent } from './MarkdownContent'
import { PERSONA } from './persona'
import { QingyanAvatar } from './QingyanAvatar'
import type { StreamStage } from './useChatStream'
import type { ChatMessage as Message } from './types'

interface MessageBubbleProps {
  message: Message
  index: number
  isLast: boolean
  isStreaming: boolean
  streamStage: StreamStage
  isCopied: boolean
  onCopy: (idx: number, content: string) => void
  onRegenerate?: () => void
}

const NAV_ROUTE_ICONS: Record<PublicRoutePath, IconType> = {
  '/': FiHome,
  '/projects': FiLayers,
  '/notes': FiFeather,
  '/experience': FiClock,
  '/about': FiUser,
  '/chat': FiMessageSquare,
}

function ThinkingIndicator({ stage }: { stage: StreamStage }) {
  const [elapsed, setElapsed] = useState(0)

  useEffect(() => {
    const start = Date.now()
    const timer = window.setInterval(() => {
      setElapsed(Math.floor((Date.now() - start) / 1000))
    }, 1000)
    return () => window.clearInterval(timer)
  }, [])

  const label =
    stage === 'thinking' ? PERSONA.stages.thinking : PERSONA.stages.retrieving

  return (
    <div className="inline-flex items-center gap-2.5 py-1 text-xs text-zinc-400">
      <span className="flex items-center gap-1" aria-hidden="true">
        {[0, 1, 2].map(i => (
          <motion.span
            key={i}
            className="h-1 w-1 rounded-full bg-zinc-400"
            animate={{ opacity: [0.2, 1, 0.2], scale: [0.9, 1.15, 0.9] }}
            transition={{
              duration: 1.1,
              repeat: Infinity,
              delay: i * 0.18,
              ease: 'easeInOut',
            }}
          />
        ))}
      </span>
      <span className="font-light tracking-wide text-zinc-400">{label}</span>
      {elapsed >= 2 && (
        <span className="font-mono text-[10px] tabular-nums text-zinc-600">
          {elapsed}s
        </span>
      )}
    </div>
  )
}

export const MessageBubble = memo(function MessageBubble({
  message,
  index,
  isLast,
  isStreaming,
  streamStage,
  isCopied,
  onCopy,
  onRegenerate,
}: MessageBubbleProps) {
  if (message.role === 'user') {
    return (
      <motion.div
        initial={{ opacity: 0, y: 6 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.18, ease: 'easeOut' }}
        className="flex justify-end"
      >
        <div className="max-w-[82%] sm:max-w-[74%] rounded-2xl rounded-tr-sm border border-white/[0.08] bg-zinc-800/75 px-4 py-3 text-[15px] leading-[1.7] tracking-[0.01em] text-zinc-100 shadow-[inset_0_1px_0_rgba(255,255,255,0.06)]">
          <p className="whitespace-pre-wrap wrap-break-words">{message.content}</p>
        </div>
      </motion.div>
    )
  }

  const waitingFirstChar = isStreaming && !message.content
  const linkedProjects: Project[] = !isStreaming
    ? (message.projectIds ?? [])
        .map(id => getProjectById(id))
        .filter((p): p is Project => Boolean(p))
    : []
  const linkedProjectPaths = new Set(
    linkedProjects.map(project => `/projects?id=${encodeURIComponent(project.id)}`)
  )
  // 渲染前强制走公开路由白名单二次校验，不合法条目静默丢弃；并避免与已展示的项目详情卡完全重复
  const safeNavigations = !isStreaming
    ? sanitizeNavigationItems(message.navigations).filter(
        item => !linkedProjectPaths.has(item.path)
      )
    : []

  return (
    <motion.article
      initial={{ opacity: 0, y: 4 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.18, ease: 'easeOut' }}
      className="group flex items-start gap-3.5 sm:gap-4"
    >
      <div className="mt-0.5">
        <QingyanAvatar size="sm" active={isStreaming} />
      </div>

      <div className="min-w-0 flex-1 space-y-2">
        {/* 身份眉标 */}
        <div className="flex items-center gap-2">
          <span className="text-xs font-medium tracking-wide text-zinc-300">
            {PERSONA.name}
          </span>
          {isStreaming && !waitingFirstChar && (
            <span className="font-mono text-[10px] uppercase tracking-[0.16em] text-zinc-500">
              {PERSONA.stages.streaming}
            </span>
          )}
        </div>

        {/* 工具 / MCP 调用状态胶囊：位于回答正文上方，平滑反映 running -> done/error */}
        {message.toolCalls && message.toolCalls.length > 0 && (
          <div
            aria-label="工具调用状态"
            className="flex flex-wrap items-center gap-1.5 pt-0.5"
          >
            {message.toolCalls.map((tool, toolIdx) => {
              const dotClass =
                tool.state === 'running'
                  ? 'bg-blue-400 animate-pulse shadow-[0_0_6px_rgba(96,165,250,0.8)]'
                  : tool.state === 'done'
                    ? 'bg-emerald-400 shadow-[0_0_6px_rgba(52,211,153,0.75)]'
                    : 'bg-amber-400 shadow-[0_0_6px_rgba(251,191,36,0.75)]'

              return (
                <span
                  key={`${tool.source}-${tool.name}-${toolIdx}`}
                  className="inline-flex items-center gap-1.5 rounded-full border border-white/[0.08] bg-white/[0.03] px-2.5 py-0.5 text-[11px] text-zinc-300 backdrop-blur-sm"
                >
                  <span aria-hidden="true" className={`h-1.5 w-1.5 rounded-full ${dotClass}`} />
                  <span className="font-light tracking-wide">{tool.label}</span>
                  {tool.source && (
                    <span className="font-mono text-[9px] uppercase tracking-[0.14em] text-zinc-500">
                      {tool.source}
                    </span>
                  )}
                </span>
              )
            })}
          </div>
        )}

        {/* 主体内容：等待首字时展示阶段指示，流式期间逐字渲染 Markdown */}
        {waitingFirstChar ? (
          <ThinkingIndicator stage={streamStage} />
        ) : (
          <MarkdownContent content={message.content} isStreaming={isStreaming} />
        )}

        {/* 全链路站内项目直达卡片：青砚聊到具体项目时自动呈现，点一下直达详情页 */}
        {linkedProjects.length > 0 && (
          <motion.div
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.3, ease: EASE_OUT }}
            className={`pt-2 grid gap-2.5 ${
              linkedProjects.length > 1 ? 'grid-cols-1 sm:grid-cols-2' : 'grid-cols-1 max-w-md'
            }`}
          >
            {linkedProjects.map(project => {
              const thumb = project.showcase?.[0]
              const isArchived = project.maintenance === 'archived'
              return (
                <Link
                  key={project.id}
                  href={`/projects?id=${encodeURIComponent(project.id)}`}
                  className="group/card relative overflow-hidden rounded-2xl border border-white/[0.08] bg-zinc-900/55 transition-all duration-300 hover:-translate-y-0.5 hover:border-white/18 hover:bg-zinc-900/85"
                >
                  <div
                    className={`h-px w-full bg-linear-to-r ${project.gradient} ${
                      isArchived ? 'opacity-35 grayscale' : ''
                    }`}
                  />
                  <div className="flex items-center gap-3.5 p-3.5">
                    {thumb && thumb.type === 'image' && (
                      <div className="relative h-12 w-16 shrink-0 overflow-hidden rounded-lg border border-white/[0.08] bg-zinc-950">
                        <Image
                          src={thumb.src}
                          alt={project.title}
                          fill
                          sizes="64px"
                          className="object-cover object-top"
                        />
                      </div>
                    )}
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <span className="truncate text-xs font-semibold tracking-tight text-zinc-100 group-hover/card:text-white">
                          {project.title}
                        </span>
                        <ProjectStatusDot
                          status={project.status}
                          maintenance={project.maintenance}
                        />
                      </div>
                      <p className="mt-0.5 truncate font-mono text-[10px] text-zinc-500">
                        {project.subtitle}
                      </p>
                    </div>
                    <FiArrowUpRight className="h-3.5 w-3.5 shrink-0 text-zinc-500 transition-all group-hover/card:translate-x-0.5 group-hover/card:-translate-y-0.5 group-hover/card:text-white" />
                  </div>
                </Link>
              )
            })}
          </motion.div>
        )}

        {/* 站内向导跳转提示卡：仅放行经公开路由白名单二次校验的条目，点击走 Next.js Link 无刷新跳转 */}
        {safeNavigations.length > 0 && (
          <motion.nav
            aria-label="站内向导推荐"
            initial={{ opacity: 0, y: 5 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.26, ease: EASE_OUT }}
            className="pt-2 space-y-1.5"
          >
            <div className="inline-flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.18em] text-zinc-500">
              <FiCompass className="h-3 w-3 text-zinc-500" aria-hidden="true" />
              <span>站内直达</span>
            </div>
            <div
              className={`grid gap-2 ${
                safeNavigations.length > 1
                  ? 'grid-cols-1 sm:grid-cols-2'
                  : 'grid-cols-1 max-w-sm'
              }`}
            >
              {safeNavigations.map(nav => {
                const basePath = extractBasePublicRoutePath(nav.path)
                const RouteIcon = basePath ? NAV_ROUTE_ICONS[basePath] : FiCompass
                return (
                  <Link
                    key={nav.path}
                    href={nav.path}
                    className="group/nav flex items-center gap-3 rounded-xl border border-white/[0.08] bg-zinc-900/50 px-3.5 py-2.5 transition-all duration-200 hover:-translate-y-0.5 hover:border-white/18 hover:bg-zinc-900/80"
                  >
                    <span
                      aria-hidden="true"
                      className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-white/[0.07] bg-white/[0.03] text-zinc-400 transition-colors group-hover/nav:border-white/15 group-hover/nav:text-zinc-100"
                    >
                      <RouteIcon className="h-3.5 w-3.5" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <span className="truncate text-xs font-medium tracking-tight text-zinc-200 group-hover/nav:text-white">
                          {nav.label}
                        </span>
                      </div>
                      {nav.reason && (
                        <p className="mt-0.5 truncate text-[11px] font-light text-zinc-500 group-hover/nav:text-zinc-400">
                          {nav.reason}
                        </p>
                      )}
                    </div>
                    <FiArrowUpRight className="h-3.5 w-3.5 shrink-0 text-zinc-500 transition-all group-hover/nav:translate-x-0.5 group-hover/nav:-translate-y-0.5 group-hover/nav:text-zinc-100" />
                  </Link>
                )
              })}
            </div>
          </motion.nav>
        )}

        {/* 底部极简操作栏：完成后常显最后一条、历史条 hover 显现 */}
        {!isStreaming && message.content && (
          <div
            className={`flex items-center gap-3 pt-1 transition-opacity duration-200 ${
              isLast ? 'opacity-100' : 'opacity-0 group-hover:opacity-100 focus-within:opacity-100'
            }`}
          >
            <button
              type="button"
              onClick={() => onCopy(index, message.content)}
              aria-label="复制回答"
              className="inline-flex items-center gap-1.5 rounded-md px-1.5 py-1 text-[11px] text-zinc-500 transition-colors hover:bg-white/[0.04] hover:text-zinc-200"
            >
              {isCopied ? (
                <>
                  <FiCheck className="h-3 w-3 text-emerald-400" />
                  <span className="text-emerald-400">已复制</span>
                </>
              ) : (
                <>
                  <FiCopy className="h-3 w-3" />
                  <span>复制</span>
                </>
              )}
            </button>

            {isLast && onRegenerate && (
              <button
                type="button"
                onClick={onRegenerate}
                aria-label="重新生成"
                className="inline-flex items-center gap-1.5 rounded-md px-1.5 py-1 text-[11px] text-zinc-500 transition-colors hover:bg-white/[0.04] hover:text-zinc-200"
              >
                <FiRefreshCw className="h-3 w-3" />
                <span>重新生成</span>
              </button>
            )}
          </div>
        )}
      </div>
    </motion.article>
  )
})
