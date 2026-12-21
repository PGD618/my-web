/**
 * 流式打字机排空节拍器（纯函数，便于单测）：
 * - 基于真实帧间隔 dt（毫秒）归一化吐字速率，确保 60Hz / 120Hz 高刷屏节奏完全一致；
 * - 对大积压采用温和加速 + 严格单帧字数上限（MAX_CHARS_PER_FRAME），杜绝首包并包瞬间炸屏；
 * - 后台标签页（isHidden）立即全量落盘，避免浏览器冻结 requestAnimationFrame 导致流式死锁。
 */

/** 单帧参与计算的最大 dt（ms），防止偶发掉帧或前台兜底定时器按极大 dt 一次性吐出一大片 */
export const MAX_FRAME_DT_MS = 50
/** 前台单帧允许吐出的最大字符数硬上限 */
export const MAX_CHARS_PER_FRAME = 4
/** 常规匀速吐字节奏（字符/秒）：60Hz 约 1 字/帧，120Hz 约每 2 帧 1 字 */
export const BASE_CHARS_PER_SECOND = 60
/** 大积压时的最高温和加速上限（字符/秒） */
export const MAX_CHARS_PER_SECOND = 150
/** 流已结束且仅剩极少字符时直接收尾落盘，避免末尾拖沓 */
export const STREAM_END_SNAP_THRESHOLD = 4
/** rAF 未按时触发时的兜底间隔（ms）；前台仅按 dt 平滑推进，后台才全量 flush */
export const DRAIN_FALLBACK_TIMEOUT_MS = 220

const NOMINAL_INITIAL_FRAME_MS = 1000 / 60
const FLOAT_EPSILON = 1e-9

export interface TypewriterDrainState {
  lastTickMs: number | null
  charBudget: number
}

export function createTypewriterDrainState(): TypewriterDrainState {
  return { lastTickMs: null, charBudget: 0 }
}

export function resetTypewriterDrainState(state: TypewriterDrainState): void {
  state.lastTickMs = null
  state.charBudget = 0
}

/**
 * 根据当前积压字符数计算平滑目标速率（字符/秒）：
 * - <= 16 字：维持 60 字/秒匀速；
 * - 17 ~ 80 字：线性温和加速至 105 字/秒；
 * - > 80 字：温和加速并严格封顶在 MAX_CHARS_PER_SECOND（150 字/秒）。
 */
export function computeDrainCharsPerSecond(backlog: number): number {
  if (backlog <= 0) return 0
  if (backlog <= 16) return BASE_CHARS_PER_SECOND
  if (backlog <= 80) {
    return BASE_CHARS_PER_SECOND + ((backlog - 16) / 64) * 45
  }
  return Math.min(MAX_CHARS_PER_SECOND, 105 + ((backlog - 80) / 180) * 45)
}

export interface ComputeDrainStepParams {
  backlog: number
  nowMs: number
  isHidden: boolean
  streamEnded: boolean
  state: TypewriterDrainState
}

/**
 * 计算本次刷新应排空的字符数，并同步更新内部时间与浮点字符预算。
 */
export function computeDrainStep({
  backlog,
  nowMs,
  isHidden,
  streamEnded,
  state,
}: ComputeDrainStepParams): number {
  if (backlog <= 0) {
    resetTypewriterDrainState(state)
    return 0
  }

  if (isHidden) {
    resetTypewriterDrainState(state)
    return backlog
  }

  if (streamEnded && backlog <= STREAM_END_SNAP_THRESHOLD) {
    resetTypewriterDrainState(state)
    return backlog
  }

  const rawDt =
    state.lastTickMs === null ? NOMINAL_INITIAL_FRAME_MS : Math.max(0, nowMs - state.lastTickMs)
  const dtMs = Math.min(rawDt, MAX_FRAME_DT_MS)
  state.lastTickMs = nowMs

  const charsPerSec = computeDrainCharsPerSecond(backlog)
  const earned = (charsPerSec * dtMs) / 1000
  state.charBudget = Math.min(state.charBudget + earned, MAX_CHARS_PER_FRAME)

  const step = Math.min(backlog, MAX_CHARS_PER_FRAME, Math.floor(state.charBudget + FLOAT_EPSILON))
  if (step > 0) {
    state.charBudget = Math.max(0, state.charBudget - step)
  }
  return step
}
