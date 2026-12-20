import { sanitizeNavigationItems } from '@/data/siteRoutes'
import type { SiteNavigationItem, ToolCallState, ToolCallStatus } from './types'

/**
 * SSE 流的增量解析：把 reader.read() 读到的字节块转成一条条 `data:` 负载。
 *
 * 两个容易踩的坑都在这里处理：
 * - 中文等多字节字符可能被切在两个 chunk 之间，TextDecoder 必须用 stream 模式，
 *   流结束时再 flush 一次；
 * - 一行 `data: {...}` 也可能被切在两个 chunk 之间，最后一个不完整的行要留在
 *   缓冲区里，等下一个 chunk 拼起来再解析。
 */
export interface SSEParser {
  /** 喂入一个字节块，返回其中已经完整的 data 负载（不含 `[DONE]`） */
  push(chunk: Uint8Array): string[]
  /** 流结束时调用，吐出缓冲区里剩下的最后一行 */
  flush(): string[]
}

export type SSEEvent =
  | { type: 'content'; content: string }
  | { type: 'status'; status: string }
  | { type: 'tool'; tool: ToolCallStatus }
  | { type: 'projects'; projects: string[] }
  | { type: 'navigations'; items: SiteNavigationItem[] }
  | { type: 'error'; error: string }
  | { type: 'done' }

const VALID_TOOL_STATES = new Set<ToolCallState>(['running', 'done', 'error'])

function extractData(lines: string[]): string[] {
  const result: string[] = []
  for (const raw of lines) {
    const line = raw.endsWith('\r') ? raw.slice(0, -1) : raw
    // 按 WHATWG SSE 规范：`data:` 后允许可选单个空格（兼容 `data:{...}` 与 `data: {...}`）
    if (!/^data:/.test(line)) continue
    const data = line.replace(/^data:\s?/, '')
    if (data === '[DONE]') continue
    result.push(data)
  }
  return result
}

export function createSSEParser(): SSEParser {
  const decoder = new TextDecoder()
  let buffer = ''

  return {
    push(chunk) {
      buffer += decoder.decode(chunk, { stream: true })
      const lines = buffer.split('\n')
      buffer = lines.pop() ?? ''
      return extractData(lines)
    },
    flush() {
      buffer += decoder.decode()
      const rest = buffer
      buffer = ''
      return rest ? extractData([rest]) : []
    },
  }
}

function parseToolPayload(raw: unknown): ToolCallStatus | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null
  const obj = raw as Record<string, unknown>

  const name = typeof obj.name === 'string' ? obj.name.trim() : ''
  if (!name) return null

  const state = typeof obj.state === 'string' ? (obj.state.trim() as ToolCallState) : null
  if (!state || !VALID_TOOL_STATES.has(state)) return null

  const source = typeof obj.source === 'string' ? obj.source.trim() : ''
  const label =
    typeof obj.label === 'string' && obj.label.trim() ? obj.label.trim() : name

  return { name, source, label, state }
}

/**
 * 将单条 SSE `data:` 负载解析为类型安全的事件数组（兼容单帧同时包含多个字段的情况）。
 */
export function parseSSEEvents(raw: string): SSEEvent[] {
  const trimmed = raw.trim()
  if (!trimmed) return []
  if (trimmed === '[DONE]') return [{ type: 'done' }]

  let parsed: unknown
  try {
    parsed = JSON.parse(trimmed)
  } catch {
    return []
  }

  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    return []
  }

  const obj = parsed as Record<string, unknown>
  const events: SSEEvent[] = []

  if (typeof obj.error === 'string' && obj.error) {
    events.push({ type: 'error', error: obj.error })
  }

  if (obj.tool !== undefined) {
    const tool = parseToolPayload(obj.tool)
    if (tool) {
      events.push({ type: 'tool', tool })
    }
  }

  if (typeof obj.status === 'string' && obj.status) {
    events.push({ type: 'status', status: obj.status })
  }

  if (typeof obj.content === 'string' && obj.content) {
    events.push({ type: 'content', content: obj.content })
  }

  if (Array.isArray(obj.projects)) {
    const projectIds = obj.projects.filter(
      (id): id is string => typeof id === 'string' && id.trim().length > 0
    )
    if (projectIds.length > 0) {
      events.push({ type: 'projects', projects: projectIds })
    }
  }

  // 兼容两种站内向导事件协议：
  // 1) { "type": "navigations", "items": [...] }
  // 2) { "navigations": [...] }
  const rawNavigations =
    obj.type === 'navigations' && Array.isArray(obj.items)
      ? obj.items
      : Array.isArray(obj.navigations)
        ? obj.navigations
        : null
  if (rawNavigations) {
    const items = sanitizeNavigationItems(rawNavigations)
    if (items.length > 0) {
      events.push({ type: 'navigations', items })
    }
  }

  if (obj.done === true) {
    events.push({ type: 'done' })
  }

  return events
}

/**
 * 解析单条 SSE `data:` 负载，返回首个有效类型事件；无法识别时返回 null。
 */
export function parseSSEEvent(raw: string): SSEEvent | null {
  return parseSSEEvents(raw)[0] ?? null
}
