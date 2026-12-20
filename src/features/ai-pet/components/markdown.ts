import { sanitizePublicInternalHref } from '@/data/siteRoutes'

/**
 * 轻量、流式友好的纯数据结构 Markdown 解析器（零依赖、无 dangerouslySetInnerHTML）。
 * 覆盖对话场景常见语法：标题、段落、无序/有序列表、引用、分割线、围栏代码块（含流式未闭合）、
 * 以及行内粗体、斜体、行内代码与安全链接。
 */

export type MarkdownBlock =
  | { type: 'heading'; level: 1 | 2 | 3; text: string }
  | { type: 'code'; lang: string; content: string }
  | { type: 'blockquote'; lines: string[] }
  | { type: 'ul'; items: string[] }
  | { type: 'ol'; items: string[] }
  | { type: 'hr' }
  | { type: 'paragraph'; text: string }

export type InlineToken =
  | { type: 'text'; text: string }
  | { type: 'code'; text: string }
  | { type: 'bold'; text: string }
  | { type: 'italic'; text: string }
  | { type: 'link'; text: string; href: string }

export function isSafeUrl(href: string): boolean {
  const trimmed = href.trim()
  if (!trimmed || /[\u0000-\u001f\u007f]/.test(trimmed)) return false
  if (trimmed.startsWith('/')) {
    return sanitizePublicInternalHref(trimmed) !== null
  }
  try {
    const parsed = new URL(trimmed)
    return parsed.protocol === 'https:' || parsed.protocol === 'http:' || parsed.protocol === 'mailto:'
  } catch {
    return false
  }
}

export function parseMarkdownBlocks(source: string): MarkdownBlock[] {
  const normalized = source.replace(/\r\n/g, '\n')
  const lines = normalized.split('\n')
  const blocks: MarkdownBlock[] = []

  let i = 0
  while (i < lines.length) {
    const line = lines[i]
    const trimmed = line.trim()

    if (!trimmed) {
      i++
      continue
    }

    // 围栏代码块（流式输出中途未闭合时也安全收集到末尾）
    const fenceMatch = trimmed.match(/^```([\w.+-]*)\s*$/)
    if (fenceMatch) {
      const lang = fenceMatch[1] || ''
      const codeLines: string[] = []
      i++
      while (i < lines.length && !lines[i].trim().startsWith('```')) {
        codeLines.push(lines[i])
        i++
      }
      if (i < lines.length && lines[i].trim().startsWith('```')) {
        i++
      }
      blocks.push({ type: 'code', lang, content: codeLines.join('\n') })
      continue
    }

    // 分割线
    if (/^(-{3,}|\*{3,}|_{3,})$/.test(trimmed)) {
      blocks.push({ type: 'hr' })
      i++
      continue
    }

    // 标题 # / ## / ###
    const headingMatch = trimmed.match(/^(#{1,3})\s+(.+)$/)
    if (headingMatch) {
      blocks.push({
        type: 'heading',
        level: headingMatch[1].length as 1 | 2 | 3,
        text: headingMatch[2].trim(),
      })
      i++
      continue
    }

    // 引用块
    if (trimmed.startsWith('>')) {
      const quoteLines: string[] = []
      while (i < lines.length && lines[i].trim().startsWith('>')) {
        quoteLines.push(lines[i].trim().replace(/^>\s?/, ''))
        i++
      }
      blocks.push({ type: 'blockquote', lines: quoteLines })
      continue
    }

    // 无序列表
    if (/^[-*+]\s+/.test(trimmed)) {
      const items: string[] = []
      while (i < lines.length && /^[-*+]\s+/.test(lines[i].trim())) {
        items.push(lines[i].trim().replace(/^[-*+]\s+/, ''))
        i++
      }
      blocks.push({ type: 'ul', items })
      continue
    }

    // 有序列表
    if (/^\d+[.)]\s+/.test(trimmed)) {
      const items: string[] = []
      while (i < lines.length && /^\d+[.)]\s+/.test(lines[i].trim())) {
        items.push(lines[i].trim().replace(/^\d+[.)]\s+/, ''))
        i++
      }
      blocks.push({ type: 'ol', items })
      continue
    }

    // 普通段落：合并连续非特殊文本行
    const paraLines: string[] = [line]
    i++
    while (i < lines.length) {
      const next = lines[i].trim()
      if (
        !next ||
        next.startsWith('```') ||
        /^#{1,3}\s+/.test(next) ||
        next.startsWith('>') ||
        /^[-*+]\s+/.test(next) ||
        /^\d+[.)]\s+/.test(next) ||
        /^(-{3,}|\*{3,}|_{3,})$/.test(next)
      ) {
        break
      }
      paraLines.push(lines[i])
      i++
    }
    blocks.push({ type: 'paragraph', text: paraLines.join('\n') })
  }

  return blocks
}

// 线性无回溯行内匹配：避免恶意超长括号序列触发 ReDoS
const INLINE_PATTERN =
  /(`[^`\n]+`)|(\[([^\]\n]+)\]\(([^\s()]+(?:\([^\s()]*\)[^\s()]*)*)\))|(\*\*([^*\n]+)\*\*)|(\*([^*\n]+)\*)/g

export function parseInlineTokens(text: string): InlineToken[] {
  const tokens: InlineToken[] = []
  let lastIndex = 0
  INLINE_PATTERN.lastIndex = 0

  let match: RegExpExecArray | null
  while ((match = INLINE_PATTERN.exec(text)) !== null) {
    if (match.index > lastIndex) {
      tokens.push({ type: 'text', text: text.slice(lastIndex, match.index) })
    }

    if (match[1]) {
      tokens.push({ type: 'code', text: match[1].slice(1, -1) })
    } else if (match[2] && match[3] && match[4]) {
      const rawHref = match[4].trim()
      if (rawHref.startsWith('/')) {
        const safeInternal = sanitizePublicInternalHref(rawHref)
        if (safeInternal) {
          tokens.push({ type: 'link', text: match[3], href: safeInternal })
        } else {
          tokens.push({ type: 'text', text: match[3] })
        }
      } else if (isSafeUrl(rawHref)) {
        tokens.push({ type: 'link', text: match[3], href: rawHref })
      } else {
        tokens.push({ type: 'text', text: match[3] })
      }
    } else if (match[5] && match[6]) {
      tokens.push({ type: 'bold', text: match[6] })
    } else if (match[7] && match[8]) {
      tokens.push({ type: 'italic', text: match[8] })
    }

    lastIndex = match.index + match[0].length
  }

  if (lastIndex < text.length) {
    tokens.push({ type: 'text', text: text.slice(lastIndex) })
  }

  return tokens
}
