import { describe, expect, it } from 'vitest'
import { formatMemosTimestamp } from './formatMemosTime'

describe('formatMemosTimestamp', () => {
  it('将 Memos UTC 时间正确转换为东八区（Asia/Shanghai）', () => {
    expect(formatMemosTimestamp('2026-11-23T11:58:04Z')).toEqual({
      dateKey: '2026-11-23',
      dateLabel: '2026年11月23日',
      timeLabel: '19:58',
      fullLabel: '2026.11.23 · 19:58',
    })

    expect(formatMemosTimestamp('2026-11-23T02:04:02Z')).toEqual({
      dateKey: '2026-11-23',
      dateLabel: '2026年11月23日',
      timeLabel: '10:04',
      fullLabel: '2026.11.23 · 10:04',
    })
  })

  it('正确处理跨日进位（UTC 16:00 及之后进入东八区次日 00:xx）', () => {
    expect(formatMemosTimestamp('2026-11-23T16:00:00Z')).toEqual({
      dateKey: '2026-11-24',
      dateLabel: '2026年11月24日',
      timeLabel: '00:00',
      fullLabel: '2026.11.24 · 00:00',
    })

    expect(formatMemosTimestamp('2026-12-31T18:30:15Z')).toEqual({
      dateKey: '2027-01-01',
      dateLabel: '2027年1月1日',
      timeLabel: '02:30',
      fullLabel: '2027.01.01 · 02:30',
    })
  })

  it('兼容带纳秒小数位与非零时区偏移的 ISO 时间串', () => {
    expect(formatMemosTimestamp('2026-11-23T11:58:04.123456789Z')).toEqual({
      dateKey: '2026-11-23',
      dateLabel: '2026年11月23日',
      timeLabel: '19:58',
      fullLabel: '2026.11.23 · 19:58',
    })

    expect(formatMemosTimestamp('2026-11-23T19:58:04+08:00')).toEqual({
      dateKey: '2026-11-23',
      dateLabel: '2026年11月23日',
      timeLabel: '19:58',
      fullLabel: '2026.11.23 · 19:58',
    })
  })

  it('仅含日期时保留日期且不拼时分，非法或空值返回 null', () => {
    expect(formatMemosTimestamp('2026-03-05')).toEqual({
      dateKey: '2026-03-05',
      dateLabel: '2026年3月5日',
      timeLabel: '',
      fullLabel: '2026.03.05',
    })
    expect(formatMemosTimestamp(null)).toBeNull()
    expect(formatMemosTimestamp('')).toBeNull()
    expect(formatMemosTimestamp('not-a-date')).toBeNull()
  })
})
