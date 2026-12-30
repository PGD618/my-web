import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { NextRequest } from 'next/server'
import { GET, POST } from './route'
import {
  NOW_PLAYING_TTL_MS,
  resetNowPlayingStoreForTests,
} from '@/server/nowPlayingStore'

const SYNC_TOKEN = 'nanmu-music-sync-secret-2026'

function makePostReq(body: unknown, token?: string) {
  const headers: Record<string, string> = {
    'content-type': 'application/json',
  }
  if (token !== undefined) {
    headers.authorization = `Bearer ${token}`
  }
  return new NextRequest('https://www.pgdream.cn/api/music/now-playing', {
    method: 'POST',
    headers,
    body: typeof body === 'string' ? body : JSON.stringify(body),
  })
}

function makeValidPayload(overrides: Record<string, unknown> = {}) {
  return {
    isPlaying: true,
    updatedAt: new Date().toISOString(),
    track: {
      title: '青花瓷',
      artist: '周杰伦',
      album: '我很忙',
      format: 'FLAC',
      audioBadge: 'Hi-Res',
      specText: '96kHz · 24bit',
      isHiRes: true,
      isLossless: true,
      duration: 239.4,
    },
    ...overrides,
  }
}

describe('/api/music/now-playing', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date('2026-12-20T04:00:00.000Z'))
    resetNowPlayingStoreForTests()
  })

  afterEach(() => {
    vi.useRealTimers()
    vi.unstubAllEnvs()
    resetNowPlayingStoreForTests()
  })

  it('未配置 MUSIC_SYNC_TOKEN 时 POST 返回 503', async () => {
    vi.stubEnv('MUSIC_SYNC_TOKEN', '')
    const res = await POST(makePostReq(makeValidPayload(), SYNC_TOKEN))
    expect(res.status).toBe(503)
  })

  it('缺少或错误的 Bearer 令牌返回 401', async () => {
    vi.stubEnv('MUSIC_SYNC_TOKEN', SYNC_TOKEN)

    const missing = await POST(makePostReq(makeValidPayload()))
    expect(missing.status).toBe(401)

    const wrong = await POST(makePostReq(makeValidPayload(), 'wrong-token'))
    expect(wrong.status).toBe(401)

    const diffLen = await POST(makePostReq(makeValidPayload(), `${SYNC_TOKEN}-extra`))
    expect(diffLen.status).toBe(401)
  })

  it('非法 JSON 或缺字段载荷返回 400', async () => {
    vi.stubEnv('MUSIC_SYNC_TOKEN', SYNC_TOKEN)

    const broken = await POST(makePostReq('{broken', SYNC_TOKEN))
    expect(broken.status).toBe(400)

    const badShape = await POST(
      makePostReq({ isPlaying: 'yes', updatedAt: 'not-a-date', track: null }, SYNC_TOKEN)
    )
    expect(badShape.status).toBe(400)

    const oversized = await POST(
      makePostReq(JSON.stringify({ isPlaying: true, pad: 'x'.repeat(9 * 1024) }), SYNC_TOKEN)
    )
    expect(oversized.status).toBe(413)
    expect(oversized.headers.get('cross-origin-resource-policy')).toBe('same-origin')
  })

  it('合法 POST 写入后 GET 返回清洗后的曲目，并剥离未声明敏感字段与截断超长字符串', async () => {
    vi.stubEnv('MUSIC_SYNC_TOKEN', SYNC_TOKEN)

    const longTitle = 'A'.repeat(260)
    const payload = {
      isPlaying: true,
      updatedAt: '2026-12-20T04:00:00.000Z',
      secretLeak: 'should-be-stripped',
      track: {
        title: longTitle,
        artist: '陈奕迅',
        album: 'U87',
        format: 'FLAC',
        audioBadge: 'FLAC',
        specText: '44.1kHz · 16bit',
        isHiRes: false,
        isLossless: true,
        duration: 256.8,
        path: '/home/orion/Music/private.flac',
        coverPath: '/tmp/cover.jpg',
        mediaServerInfo: { token: 'leaked-token' },
      },
    }

    const postRes = await POST(makePostReq(payload, SYNC_TOKEN))
    expect(postRes.status).toBe(200)
    expect(await postRes.json()).toEqual({ ok: true })

    const getRes = await GET()
    expect(getRes.status).toBe(200)
    expect(getRes.headers.get('cache-control')).toBe('no-store')
    expect(getRes.headers.get('cross-origin-resource-policy')).toBe('same-origin')
    expect(postRes.headers.get('cross-origin-resource-policy')).toBe('same-origin')

    const body = (await getRes.json()) as Record<string, unknown>
    expect(body).toEqual({
      isPlaying: true,
      updatedAt: '2026-12-20T04:00:00.000Z',
      track: {
        title: 'A'.repeat(200),
        artist: '陈奕迅',
        album: 'U87',
        format: 'FLAC',
        audioBadge: 'FLAC',
        specText: '44.1kHz · 16bit',
        isHiRes: false,
        isLossless: true,
        duration: 257,
      },
    })
    expect('secretLeak' in body).toBe(false)
    expect('path' in (body.track as Record<string, unknown>)).toBe(false)
    expect('coverPath' in (body.track as Record<string, unknown>)).toBe(false)
    expect('mediaServerInfo' in (body.track as Record<string, unknown>)).toBe(false)
  })

  it('超过 15 分钟 TTL 后 GET 自动回落为未播放状态', async () => {
    vi.stubEnv('MUSIC_SYNC_TOKEN', SYNC_TOKEN)

    const postRes = await POST(makePostReq(makeValidPayload(), SYNC_TOKEN))
    expect(postRes.status).toBe(200)

    // 14 分钟内仍有效
    vi.advanceTimersByTime(NOW_PLAYING_TTL_MS - 60_000)
    const activeRes = await GET()
    const activeBody = (await activeRes.json()) as { isPlaying: boolean; track: unknown }
    expect(activeBody.isPlaying).toBe(true)
    expect(activeBody.track).not.toBeNull()

    // 超过 15 分钟自动过期
    vi.advanceTimersByTime(61_000)
    const expiredRes = await GET()
    expect(await expiredRes.json()).toEqual({
      isPlaying: false,
      updatedAt: null,
      track: null,
    })
  })
})
