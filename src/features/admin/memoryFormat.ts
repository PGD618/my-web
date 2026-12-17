import type { MemosMemory } from './types'

export interface ParsedMemoryTime {
  /** YYYY-MM-DD，用于按日期分组与筛选 */
  dateKey: string
  /** 如「2026年12月17日」 */
  dateLabel: string
  /** 如「20:29」 */
  timeLabel: string
  /** 如「2026.12.17 · 20:29」 */
  fullLabel: string
}

const ISO_PREFIX_RE = /^(\d{4})-(\d{2})-(\d{2})(?:[T ](\d{2}):(\d{2}))?/

/**
 * 解析 MemOS 返回的 created_at（常见形式为含纳秒的 `2026-12-17T20:29:16.300307000+00:00`）。
 *
 * 直接提取 ISO 前缀的年月日与时分，避免：
 * 1. 纳秒小数位在部分运行环境下导致 Date.parse 失败或展示冗长原串；
 * 2. MemOS 将本地挂钟时间标记为 +00:00 时，经浏览器本地时区再叠加 +8 小时导致时间错位。
 */
export function parseMemoryTimestamp(raw: string | null | undefined): ParsedMemoryTime | null {
  if (!raw) return null
  const match = ISO_PREFIX_RE.exec(raw.trim())
  if (!match) return null

  const [, year, month, day, hour, minute] = match
  const dateKey = `${year}-${month}-${day}`
  const dateLabel = `${year}年${Number(month)}月${Number(day)}日`
  const timeLabel = hour !== undefined && minute !== undefined ? `${hour}:${minute}` : ''
  const fullLabel = timeLabel ? `${year}.${month}.${day} · ${timeLabel}` : `${year}.${month}.${day}`

  return { dateKey, dateLabel, timeLabel, fullLabel }
}

export interface MemoryDateGroup {
  dateKey: string
  dateLabel: string
  items: MemosMemory[]
}

/**
 * 保持后端返回的倒序排列，将相邻同日期的记忆归为一组展示。
 */
export function groupMemoriesByDate(items: MemosMemory[]): MemoryDateGroup[] {
  const groups: MemoryDateGroup[] = []

  for (const item of items) {
    const parsed = parseMemoryTimestamp(item.created_at)
    const dateKey = parsed?.dateKey ?? 'undated'
    const dateLabel = parsed?.dateLabel ?? '更早记录'

    const last = groups[groups.length - 1]
    if (last && last.dateKey === dateKey) {
      last.items.push(item)
    } else {
      groups.push({ dateKey, dateLabel, items: [item] })
    }
  }

  return groups
}

/**
 * 按关键词模糊筛选记忆正文、日期（支持 `2026-12-17`、`12月17日`、`2026.12.17`）。
 */
export function filterMemories(items: MemosMemory[], rawQuery: string): MemosMemory[] {
  const query = rawQuery.trim().toLowerCase()
  if (!query) return items

  return items.filter(item => {
    if (item.text.toLowerCase().includes(query)) return true
    const parsed = parseMemoryTimestamp(item.created_at)
    if (!parsed) return false
    return (
      parsed.dateKey.includes(query) ||
      parsed.dateLabel.includes(query) ||
      parsed.fullLabel.toLowerCase().includes(query)
    )
  })
}

export function countMemories(items: MemosMemory[]): { visible: number; folded: number } {
  let folded = 0
  for (const item of items) {
    folded += item.duplicate_ids?.length ?? 0
  }
  return { visible: items.length, folded }
}
