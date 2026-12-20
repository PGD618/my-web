// 仅在服务端运行：金丝楠音乐 Now Playing 内存态存储、字段严格清洗与 15 分钟过期校验。

export interface SanitizedTrackMetadata {
  title: string
  artist: string
  album: string
  format: string
  audioBadge: string
  specText: string | null
  isHiRes: boolean
  isLossless: boolean
  duration: number
}

export interface NowPlayingSyncPayload {
  isPlaying: boolean
  updatedAt: string
  track: SanitizedTrackMetadata | null
}

export interface NowPlayingPublicView {
  isPlaying: boolean
  updatedAt: string | null
  track: SanitizedTrackMetadata | null
}

export const NOW_PLAYING_TTL_MS = 15 * 60 * 1000
const MAX_STRING_LENGTH = 200
const MAX_TIMESTAMP_LENGTH = 64
const MAX_DURATION_SECONDS = 7 * 24 * 60 * 60

interface StoredRecord {
  payload: NowPlayingSyncPayload
  receivedAt: number
}

const STORE_KEY = Symbol.for('pgd.myWeb.nowPlayingStore')

type GlobalWithStore = typeof globalThis & {
  [STORE_KEY]?: StoredRecord | null
}

function getGlobalStore(): GlobalWithStore {
  return globalThis as GlobalWithStore
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value)
}

function sanitizeString(value: unknown, maxLen: number = MAX_STRING_LENGTH): string | null {
  if (typeof value !== 'string') return null
  return value.trim().slice(0, maxLen)
}

/**
 * 严格校验并清洗来自金丝楠音乐的 NowPlayingSyncPayload：
 * - 拒绝非布尔、非法时间戳、非数字时长等异常结构；
 * - 仅保留协议白名单中的字段，彻底剥离任何多余/敏感字段（如本地路径、Token 等）；
 * - 所有字符串字段统一截断至最大 200 字符。
 */
export function validateNowPlayingPayload(input: unknown): NowPlayingSyncPayload | null {
  if (!isPlainObject(input)) return null
  if (typeof input.isPlaying !== 'boolean') return null

  const updatedAt = sanitizeString(input.updatedAt, MAX_TIMESTAMP_LENGTH)
  if (!updatedAt || !Number.isFinite(Date.parse(updatedAt))) {
    return null
  }

  if (input.track === null) {
    return {
      isPlaying: false,
      updatedAt,
      track: null,
    }
  }

  if (!isPlainObject(input.track)) return null

  const title = sanitizeString(input.track.title)
  const artist = sanitizeString(input.track.artist)
  const album = sanitizeString(input.track.album)
  const format = sanitizeString(input.track.format)
  const audioBadge = sanitizeString(input.track.audioBadge)

  if (
    title === null ||
    artist === null ||
    album === null ||
    format === null ||
    audioBadge === null
  ) {
    return null
  }

  let specText: string | null = null
  if (input.track.specText !== null && input.track.specText !== undefined) {
    const cleanSpec = sanitizeString(input.track.specText)
    if (cleanSpec === null) return null
    specText = cleanSpec || null
  }

  if (typeof input.track.isHiRes !== 'boolean' || typeof input.track.isLossless !== 'boolean') {
    return null
  }

  if (
    typeof input.track.duration !== 'number' ||
    !Number.isFinite(input.track.duration) ||
    input.track.duration < 0 ||
    input.track.duration > MAX_DURATION_SECONDS
  ) {
    return null
  }

  return {
    isPlaying: input.isPlaying && title.length > 0,
    updatedAt,
    track: {
      title,
      artist,
      album,
      format,
      audioBadge,
      specText,
      isHiRes: input.track.isHiRes,
      isLossless: input.track.isLossless,
      duration: Math.round(input.track.duration),
    },
  }
}

export function saveNowPlaying(
  payload: NowPlayingSyncPayload,
  nowMs: number = Date.now()
): void {
  const store = getGlobalStore()
  store[STORE_KEY] = {
    payload: {
      isPlaying: payload.isPlaying,
      updatedAt: payload.updatedAt,
      track: payload.track ? { ...payload.track } : null,
    },
    receivedAt: nowMs,
  }
}

export function getNowPlaying(nowMs: number = Date.now()): NowPlayingPublicView {
  const record = getGlobalStore()[STORE_KEY]
  if (!record) {
    return { isPlaying: false, updatedAt: null, track: null }
  }

  const updatedMs = Date.parse(record.payload.updatedAt)
  const isStaleByReceive = nowMs - record.receivedAt > NOW_PLAYING_TTL_MS
  const isStaleByTimestamp = Number.isFinite(updatedMs) && nowMs - updatedMs > NOW_PLAYING_TTL_MS

  if (isStaleByReceive || isStaleByTimestamp) {
    return { isPlaying: false, updatedAt: null, track: null }
  }

  return {
    isPlaying: record.payload.isPlaying,
    updatedAt: record.payload.updatedAt,
    track: record.payload.track ? { ...record.payload.track } : null,
  }
}

export function resetNowPlayingStoreForTests(): void {
  getGlobalStore()[STORE_KEY] = null
}
