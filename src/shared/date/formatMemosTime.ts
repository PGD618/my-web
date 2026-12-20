export interface FormattedMemosTime {
  /** YYYY-MM-DD（Asia/Shanghai） */
  dateKey: string
  /** 如「2026年11月23日」 */
  dateLabel: string
  /** 如「19:58」（纯日期输入时为空串） */
  timeLabel: string
  /** 如「2026.11.23 · 19:58」 */
  fullLabel: string
}

const SHANGHAI_TIME_ZONE = 'Asia/Shanghai'
const DATE_ONLY_RE = /^(\d{4})-(\d{2})-(\d{2})$/
// 兼容带纳秒小数位的 ISO 时间串（如 2026-11-23T11:58:04.123456789Z）
const FRACTIONAL_SECONDS_RE = /(\.\d{3})\d+(?=(?:Z|[+-]\d{2}:?\d{2})?$)/i

const shanghaiFormatter = new Intl.DateTimeFormat('zh-CN', {
  timeZone: SHANGHAI_TIME_ZONE,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  hour12: false,
  hourCycle: 'h23',
})

/**
 * 将 Memos 返回的真实 UTC / 带时区 ISO 时间串统一格式化为东八区（Asia/Shanghai）。
 * 使用固定 locale 与固定 timeZone 的 Intl.DateTimeFormat.formatToParts，
 * 确保 Vercel 服务端（UTC+0）SSR 与任意时区客户端 hydration 输出完全一致。
 */
export function formatMemosTimestamp(
  raw: string | null | undefined
): FormattedMemosTime | null {
  if (!raw) return null
  const trimmed = raw.trim()
  if (!trimmed) return null

  const dateOnlyMatch = DATE_ONLY_RE.exec(trimmed)
  if (dateOnlyMatch) {
    const [, year, month, day] = dateOnlyMatch
    return {
      dateKey: `${year}-${month}-${day}`,
      dateLabel: `${year}年${Number(month)}月${Number(day)}日`,
      timeLabel: '',
      fullLabel: `${year}.${month}.${day}`,
    }
  }

  const normalized = trimmed.replace(FRACTIONAL_SECONDS_RE, '$1')
  const parsed = new Date(normalized)
  if (Number.isNaN(parsed.getTime())) {
    return null
  }

  const parts = shanghaiFormatter.formatToParts(parsed)
  let year = ''
  let month = ''
  let day = ''
  let hour = ''
  let minute = ''

  for (const part of parts) {
    switch (part.type) {
      case 'year':
        year = part.value
        break
      case 'month':
        month = part.value.padStart(2, '0')
        break
      case 'day':
        day = part.value.padStart(2, '0')
        break
      case 'hour':
        // 部分 ICU 实现在午夜可能返回 "24"，防御性归零为 "00"
        hour = part.value === '24' ? '00' : part.value.padStart(2, '0')
        break
      case 'minute':
        minute = part.value.padStart(2, '0')
        break
      default:
        break
    }
  }

  if (!year || !month || !day) {
    return null
  }

  const dateKey = `${year}-${month}-${day}`
  const dateLabel = `${year}年${Number(month)}月${Number(day)}日`
  const timeLabel = hour && minute ? `${hour}:${minute}` : ''
  const fullLabel = timeLabel
    ? `${year}.${month}.${day} · ${timeLabel}`
    : `${year}.${month}.${day}`

  return { dateKey, dateLabel, timeLabel, fullLabel }
}
