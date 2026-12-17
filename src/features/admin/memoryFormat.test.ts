import { describe, it, expect } from 'vitest'
import {
  countMemories,
  filterMemories,
  groupMemoriesByDate,
  parseMemoryTimestamp,
} from './memoryFormat'
import type { MemosMemory } from './types'

function makeMemory(id: string, text: string, created_at: string | null, duplicate_ids?: string[]): MemosMemory {
  return {
    id,
    text,
    memory_type: 'LongTermMemory',
    status: 'activated',
    relativity: 1,
    created_at,
    info: {},
    duplicate_ids,
  }
}

describe('parseMemoryTimestamp', () => {
  it('解析含纳秒的 MemOS ISO 时间串且保留原始墙钟时分', () => {
    expect(parseMemoryTimestamp('2026-12-17T20:29:16.300307000+00:00')).toEqual({
      dateKey: '2026-12-17',
      dateLabel: '2026年12月17日',
      timeLabel: '20:29',
      fullLabel: '2026.12.17 · 20:29',
    })
  })

  it('仅含日期时正常格式化，空或非法值返回 null', () => {
    expect(parseMemoryTimestamp('2026-03-05')).toEqual({
      dateKey: '2026-03-05',
      dateLabel: '2026年3月5日',
      timeLabel: '',
      fullLabel: '2026.03.05',
    })
    expect(parseMemoryTimestamp(null)).toBeNull()
    expect(parseMemoryTimestamp('invalid')).toBeNull()
  })
})

describe('groupMemoriesByDate', () => {
  it('按相邻同日期分组并把无日期条目归入「更早记录」', () => {
    const items = [
      makeMemory('1', '今天第一条', '2026-12-17T20:29:16.300307000+00:00'),
      makeMemory('2', '今天第二条', '2026-12-17T18:01:38.820625000+00:00'),
      makeMemory('3', '昨天一条', '2026-12-16T15:06:11.515438000+00:00'),
      makeMemory('4', '无时间', null),
    ]

    const groups = groupMemoriesByDate(items)
    expect(groups.map(g => [g.dateKey, g.dateLabel, g.items.length])).toEqual([
      ['2026-12-17', '2026年12月17日', 2],
      ['2026-12-16', '2026年12月16日', 1],
      ['undated', '更早记录', 1],
    ])
  })
})

describe('filterMemories & countMemories', () => {
  it('支持按正文（不区分大小写）和日期筛选，并统计折叠条目数', () => {
    const items = [
      makeMemory('1', '具身智能 Overmind 工作流', '2026-12-17T20:29:16+00:00', ['d1', 'd2']),
      makeMemory('2', '自学笛子与羽毛球', '2026-12-16T15:06:11+00:00'),
    ]

    expect(filterMemories(items, 'overmind').map(m => m.id)).toEqual(['1'])
    expect(filterMemories(items, '12月16日').map(m => m.id)).toEqual(['2'])
    expect(filterMemories(items, '   ').length).toBe(2)
    expect(countMemories(items)).toEqual({ visible: 2, folded: 2 })
  })
})
