'use client'

import { Fragment, useState } from 'react'
import Link from 'next/link'
import { FiCheck, FiCopy } from 'react-icons/fi'
import { sanitizePublicInternalHref } from '@/data/siteRoutes'
import { parseInlineTokens, parseMarkdownBlocks } from './markdown'

function InlineText({ text }: { text: string }) {
  const lines = text.split('\n')

  return (
    <>
      {lines.map((line, lineIdx) => {
        const tokens = parseInlineTokens(line)
        return (
          <Fragment key={lineIdx}>
            {lineIdx > 0 && <br />}
            {tokens.map((tok, i) => {
              switch (tok.type) {
                case 'code':
                  return (
                    <code
                      key={i}
                      className="rounded-md border border-white/[0.08] bg-white/[0.05] px-1.5 py-0.5 font-mono text-[13px] text-zinc-200"
                    >
                      {tok.text}
                    </code>
                  )
                case 'bold':
                  return (
                    <strong key={i} className="font-semibold text-white">
                      {tok.text}
                    </strong>
                  )
                case 'italic':
                  return (
                    <em key={i} className="italic text-zinc-300">
                      {tok.text}
                    </em>
                  )
                case 'link': {
                  if (tok.href.startsWith('/')) {
                    const safeInternal = sanitizePublicInternalHref(tok.href)
                    if (!safeInternal) {
                      return <Fragment key={i}>{tok.text}</Fragment>
                    }
                    return (
                      <Link
                        key={i}
                        href={safeInternal}
                        className="text-zinc-100 underline decoration-zinc-600 underline-offset-4 transition-colors hover:decoration-white"
                      >
                        {tok.text}
                      </Link>
                    )
                  }
                  return (
                    <a
                      key={i}
                      href={tok.href}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-zinc-100 underline decoration-zinc-600 underline-offset-4 transition-colors hover:decoration-white"
                    >
                      {tok.text}
                    </a>
                  )
                }
                default:
                  return <Fragment key={i}>{tok.text}</Fragment>
              }
            })}
          </Fragment>
        )
      })}
    </>
  )
}

function CodeBlock({ lang, content }: { lang: string; content: string }) {
  const [copied, setCopied] = useState(false)

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(content)
      setCopied(true)
      setTimeout(() => setCopied(false), 1500)
    } catch {
      // clipboard unavailable
    }
  }

  return (
    <div className="my-3 overflow-hidden rounded-xl border border-white/[0.08] bg-zinc-900/90">
      <div className="flex items-center justify-between border-b border-white/[0.06] bg-white/[0.02] px-3.5 py-1.5">
        <span className="font-mono text-[10px] uppercase tracking-[0.18em] text-zinc-500">
          {lang || 'code'}
        </span>
        <button
          type="button"
          onClick={handleCopy}
          className="inline-flex items-center gap-1 text-[11px] text-zinc-500 transition-colors hover:text-zinc-200"
        >
          {copied ? (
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
      </div>
      <pre className="custom-scrollbar overflow-x-auto p-3.5 font-mono text-[13px] leading-relaxed text-zinc-200">
        <code>{content}</code>
      </pre>
    </div>
  )
}

function StreamingCursor() {
  return (
    <span
      aria-hidden="true"
      className="ml-1 inline-block h-[15px] w-[2px] translate-y-[2px] animate-pulse rounded-full bg-zinc-300"
    />
  )
}

export function MarkdownContent({
  content,
  isStreaming = false,
  className,
}: {
  content: string
  isStreaming?: boolean
  className?: string
}) {
  const blocks = parseMarkdownBlocks(content)

  if (blocks.length === 0) {
    return null
  }

  const lastIdx = blocks.length - 1

  return (
    <div
      className={
        className ??
        'space-y-3 text-[15px] leading-[1.85] tracking-[0.01em] text-zinc-200 wrap-break-words'
      }
    >
      {blocks.map((block, idx) => {
        const showCursor = isStreaming && idx === lastIdx

        switch (block.type) {
          case 'heading': {
            const cls =
              block.level === 1
                ? 'pt-2 first:pt-0 text-lg font-semibold tracking-tight text-white'
                : block.level === 2
                  ? 'pt-2 first:pt-0 text-base font-semibold tracking-tight text-white'
                  : 'pt-1 first:pt-0 text-[15px] font-semibold text-zinc-100'
            return (
              <p key={idx} className={cls}>
                <InlineText text={block.text} />
                {showCursor && <StreamingCursor />}
              </p>
            )
          }
          case 'code':
            return (
              <div key={idx}>
                <CodeBlock lang={block.lang} content={block.content} />
                {showCursor && <StreamingCursor />}
              </div>
            )
          case 'blockquote':
            return (
              <blockquote
                key={idx}
                className="border-l-2 border-zinc-700 pl-3.5 text-zinc-400 space-y-1"
              >
                {block.lines.map((line, i) => (
                  <p key={i}>
                    <InlineText text={line} />
                    {showCursor && i === block.lines.length - 1 && <StreamingCursor />}
                  </p>
                ))}
              </blockquote>
            )
          case 'ul':
            return (
              <ul key={idx} className="space-y-1.5 pl-1">
                {block.items.map((item, i) => (
                  <li key={i} className="flex items-start gap-2.5">
                    <span
                      aria-hidden="true"
                      className="mt-[11px] h-1 w-1 shrink-0 rounded-full bg-zinc-500"
                    />
                    <span className="flex-1">
                      <InlineText text={item} />
                      {showCursor && i === block.items.length - 1 && <StreamingCursor />}
                    </span>
                  </li>
                ))}
              </ul>
            )
          case 'ol':
            return (
              <ol key={idx} className="space-y-1.5 pl-1">
                {block.items.map((item, i) => (
                  <li key={i} className="flex items-start gap-2.5">
                    <span className="mt-[2px] min-w-[1.25rem] font-mono text-xs tabular-nums text-zinc-500">
                      {i + 1}.
                    </span>
                    <span className="flex-1">
                      <InlineText text={item} />
                      {showCursor && i === block.items.length - 1 && <StreamingCursor />}
                    </span>
                  </li>
                ))}
              </ol>
            )
          case 'hr':
            return <hr key={idx} className="my-4 border-white/[0.06]" />
          default:
            return (
              <p key={idx}>
                <InlineText text={block.text} />
                {showCursor && <StreamingCursor />}
              </p>
            )
        }
      })}
    </div>
  )
}
