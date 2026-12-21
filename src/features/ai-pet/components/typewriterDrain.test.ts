import { describe, expect, it } from 'vitest'
import {
  BASE_CHARS_PER_SECOND,
  MAX_CHARS_PER_FRAME,
  MAX_CHARS_PER_SECOND,
  STREAM_END_SNAP_THRESHOLD,
  computeDrainCharsPerSecond,
  computeDrainStep,
  createTypewriterDrainState,
} from './typewriterDrain'

function simulateDrain(opts: {
  initialBacklog: number
  frameIntervalMs: number
  durationMs: number
  streamEnded?: boolean
}) {
  const state = createTypewriterDrainState()
  let remaining = opts.initialBacklog
  let emitted = 0
  let maxSingleStep = 0
  let t = 0

  while (t <= opts.durationMs && remaining > 0) {
    const step = computeDrainStep({
      backlog: remaining,
      nowMs: t,
      isHidden: false,
      streamEnded: opts.streamEnded ?? false,
      state,
    })
    maxSingleStep = Math.max(maxSingleStep, step)
    emitted += step
    remaining -= step
    t += opts.frameIntervalMs
  }

  return { emitted, remaining, maxSingleStep }
}

describe('typewriterDrain 打字机排空节拍器', () => {
  it('按 dt 归一化：60Hz 与 120Hz 高刷屏在相同时间窗内吐字量基本一致，不会翻倍炸屏', () => {
    const at60Hz = simulateDrain({
      initialBacklog: 200,
      frameIntervalMs: 1000 / 60,
      durationMs: 500,
    })
    const at120Hz = simulateDrain({
      initialBacklog: 200,
      frameIntervalMs: 1000 / 120,
      durationMs: 500,
    })

    // 120Hz 与 60Hz 在 500ms 内的输出差异应在数个字符以内（不会出现 120Hz 速度翻倍）
    expect(Math.abs(at120Hz.emitted - at60Hz.emitted)).toBeLessThanOrEqual(4)
    expect(at60Hz.maxSingleStep).toBeLessThanOrEqual(MAX_CHARS_PER_FRAME)
    expect(at120Hz.maxSingleStep).toBeLessThanOrEqual(MAX_CHARS_PER_FRAME)
  })

  it('首包超大积压（200~500 字）在 120Hz 前 83ms 内受严格单帧上限约束，不会瞬间炸出大半篇正文', () => {
    const burst200At120Hz = simulateDrain({
      initialBacklog: 200,
      frameIntervalMs: 1000 / 120,
      durationMs: 83,
    })

    // 旧逻辑 Math.ceil(backlog / 10) 在 120Hz 10 帧（83ms）会泄出 130+ 字；新逻辑仅平滑吐出十几字
    expect(burst200At120Hz.emitted).toBeGreaterThanOrEqual(8)
    expect(burst200At120Hz.emitted).toBeLessThanOrEqual(20)
    expect(burst200At120Hz.maxSingleStep).toBeLessThanOrEqual(MAX_CHARS_PER_FRAME)

    // 极端积压（500 字）叠加超大 dt（前台 220ms 兜底定时器触发）单帧也绝不超过 MAX_CHARS_PER_FRAME
    const state = createTypewriterDrainState()
    const first = computeDrainStep({
      backlog: 500,
      nowMs: 100,
      isHidden: false,
      streamEnded: false,
      state,
    })
    const afterStall = computeDrainStep({
      backlog: 500 - first,
      nowMs: 320, // +220ms 前台卡顿/兜底定时器触发
      isHidden: false,
      streamEnded: false,
      state,
    })
    expect(first).toBeLessThanOrEqual(MAX_CHARS_PER_FRAME)
    expect(afterStall).toBeGreaterThanOrEqual(1)
    expect(afterStall).toBeLessThanOrEqual(MAX_CHARS_PER_FRAME)
  })

  it('常规小积压维持匀速节拍，大积压温和加速且严格封顶在 MAX_CHARS_PER_SECOND', () => {
    expect(computeDrainCharsPerSecond(0)).toBe(0)
    expect(computeDrainCharsPerSecond(1)).toBe(BASE_CHARS_PER_SECOND)
    expect(computeDrainCharsPerSecond(16)).toBe(BASE_CHARS_PER_SECOND)
    expect(computeDrainCharsPerSecond(50)).toBeGreaterThan(BASE_CHARS_PER_SECOND)
    expect(computeDrainCharsPerSecond(50)).toBeLessThan(MAX_CHARS_PER_SECOND)
    expect(computeDrainCharsPerSecond(1000)).toBe(MAX_CHARS_PER_SECOND)
  })

  it('后台标签页（isHidden=true）立即全量 flush 并重置状态，避免 rAF 冻结死锁', () => {
    const state = createTypewriterDrainState()
    // 先在前台走几帧积累状态
    computeDrainStep({
      backlog: 120,
      nowMs: 0,
      isHidden: false,
      streamEnded: false,
      state,
    })
    const flushed = computeDrainStep({
      backlog: 118,
      nowMs: 50,
      isHidden: true,
      streamEnded: false,
      state,
    })

    expect(flushed).toBe(118)
    expect(state.lastTickMs).toBeNull()
    expect(state.charBudget).toBe(0)
  })

  it('流已结束且仅剩极少积压时直接收尾落盘，剩余积压较大时仍在前台平滑排空', () => {
    const smallState = createTypewriterDrainState()
    const snapped = computeDrainStep({
      backlog: STREAM_END_SNAP_THRESHOLD,
      nowMs: 100,
      isHidden: false,
      streamEnded: true,
      state: smallState,
    })
    expect(snapped).toBe(STREAM_END_SNAP_THRESHOLD)

    const largeState = createTypewriterDrainState()
    const stepped = computeDrainStep({
      backlog: 120,
      nowMs: 100,
      isHidden: false,
      streamEnded: true,
      state: largeState,
    })
    expect(stepped).toBeLessThanOrEqual(MAX_CHARS_PER_FRAME)
    expect(stepped).toBeGreaterThanOrEqual(1)
  })

  it('队列排空后自动清零欠账，避免等待网络下一包后突发泄洪', () => {
    const state = createTypewriterDrainState()
    computeDrainStep({
      backlog: 5,
      nowMs: 0,
      isHidden: false,
      streamEnded: false,
      state,
    })
    // 等待期间队列变空
    expect(
      computeDrainStep({
        backlog: 0,
        nowMs: 500,
        isHidden: false,
        streamEnded: false,
        state,
      })
    ).toBe(0)
    expect(state.lastTickMs).toBeNull()
    expect(state.charBudget).toBe(0)

    // 下一包到达时按正常首帧起步，不把 500ms 等待算进欠账
    const nextStep = computeDrainStep({
      backlog: 10,
      nowMs: 800,
      isHidden: false,
      streamEnded: false,
      state,
    })
    expect(nextStep).toBe(1)
  })
})
