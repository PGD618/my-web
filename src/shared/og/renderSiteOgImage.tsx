import { readFile } from 'node:fs/promises'
import path from 'node:path'
import { ImageResponse } from 'next/og'

export const OG_IMAGE_SIZE = { width: 1200, height: 630 }
export const OG_IMAGE_ALT = 'PGD618 Studio — 以码作墨，营造一方数字器物'
export const OG_IMAGE_CONTENT_TYPE = 'image/png'

const FONTS_DIR = path.join(process.cwd(), 'src', 'assets', 'fonts')
const AVATAR_PATH = path.join(process.cwd(), 'public', 'avatar', 'pgd.png')

interface OgAssets {
  serifFont: Buffer
  sansFont: Buffer
  monoFont: Buffer
  avatarDataUrl: string
}

let cachedAssetsPromise: Promise<OgAssets> | null = null

function loadAssets(): Promise<OgAssets> {
  if (!cachedAssetsPromise) {
    cachedAssetsPromise = (async () => {
      const [serifFont, sansFont, monoFont, avatarBuf] = await Promise.all([
        readFile(path.join(FONTS_DIR, 'og-noto-serif-sc.ttf')),
        readFile(path.join(FONTS_DIR, 'og-noto-sans-sc.ttf')),
        readFile(path.join(FONTS_DIR, 'og-geist-mono.ttf')),
        readFile(AVATAR_PATH),
      ])

      return {
        serifFont,
        sansFont,
        monoFont,
        avatarDataUrl: `data:image/png;base64,${avatarBuf.toString('base64')}`,
      }
    })().catch(error => {
      cachedAssetsPromise = null
      throw error
    })
  }
  return cachedAssetsPromise
}

export async function renderSiteOgImage() {
  const { serifFont, sansFont, monoFont, avatarDataUrl } = await loadAssets()

  return new ImageResponse(
    (
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          position: 'relative',
          backgroundColor: '#09090b',
          padding: 40,
          overflow: 'hidden',
          fontFamily: '"Noto Sans SC"',
        }}
      >
        {/* 暗色点阵纹理 */}
        <div
          style={{
            position: 'absolute',
            inset: 0,
            display: 'flex',
            backgroundImage: 'radial-gradient(rgba(255,255,255,0.065) 1px, transparent 1px)',
            backgroundSize: '28px 28px',
          }}
        />

        {/* 右上克制蓝光 */}
        <div
          style={{
            position: 'absolute',
            top: -160,
            right: -120,
            width: 560,
            height: 560,
            borderRadius: 999,
            background: 'radial-gradient(circle, rgba(59,130,246,0.16) 0%, rgba(59,130,246,0) 70%)',
            display: 'flex',
          }}
        />

        {/* 左下克制靛光 */}
        <div
          style={{
            position: 'absolute',
            bottom: -180,
            left: -120,
            width: 520,
            height: 520,
            borderRadius: 999,
            background: 'radial-gradient(circle, rgba(99,102,241,0.12) 0%, rgba(99,102,241,0) 70%)',
            display: 'flex',
          }}
        />

        {/* 主画框 */}
        <div
          style={{
            position: 'relative',
            width: '100%',
            height: '100%',
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'space-between',
            borderRadius: 34,
            border: '1px solid rgba(255,255,255,0.09)',
            backgroundColor: 'rgba(18, 18, 22, 0.78)',
            padding: '48px 56px 38px',
            overflow: 'hidden',
          }}
        >
          {/* 顶部 1px 渐隐高光线 */}
          <div
            style={{
              position: 'absolute',
              top: 0,
              left: 64,
              right: 64,
              height: 1,
              background:
                'linear-gradient(90deg, rgba(255,255,255,0) 0%, rgba(255,255,255,0.22) 50%, rgba(255,255,255,0) 100%)',
              display: 'flex',
            }}
          />

          {/* 主体左右布局 */}
          <div
            style={{
              display: 'flex',
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 44,
              flex: 1,
            }}
          >
            {/* 左侧标题与副标题 */}
            <div
              style={{
                display: 'flex',
                flexDirection: 'column',
                flex: 1,
              }}
            >
              {/* 顶部标识胶囊 */}
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  alignSelf: 'flex-start',
                  gap: 10,
                  borderRadius: 999,
                  border: '1px solid rgba(255,255,255,0.1)',
                  backgroundColor: 'rgba(255,255,255,0.03)',
                  padding: '8px 16px',
                  fontFamily: '"Geist Mono"',
                  fontSize: 13,
                  letterSpacing: '0.16em',
                  color: '#a1a1aa',
                }}
              >
                <div
                  style={{
                    width: 7,
                    height: 7,
                    borderRadius: 999,
                    backgroundColor: '#34d399',
                    boxShadow: '0 0 10px rgba(52, 211, 153, 0.9)',
                    display: 'flex',
                  }}
                />
                <span>PGD618 · FULL-STACK &amp; AI SYSTEMS</span>
              </div>

              {/* 诗意主标题 */}
              <div
                style={{
                  display: 'flex',
                  flexDirection: 'column',
                  marginTop: 32,
                  fontFamily: '"Noto Serif SC"',
                  fontWeight: 600,
                  fontSize: 62,
                  lineHeight: 1.24,
                  letterSpacing: '0.04em',
                }}
              >
                <span style={{ color: '#fafafa' }}>以码作墨，</span>
                <span style={{ color: '#71717a' }}>营造一方数字器物</span>
              </div>

              {/* 副标题 */}
              <div
                style={{
                  display: 'flex',
                  marginTop: 26,
                  fontFamily: '"Noto Sans SC"',
                  fontSize: 21,
                  lineHeight: 1.6,
                  color: '#a1a1aa',
                }}
              >
                郭金波的个人主站 · 独立模块、开源作品与常驻执砚人「青砚」
              </div>
            </div>

            {/* 右侧青砚完整立绘卡 */}
            <div
              style={{
                width: 242,
                height: 330,
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                justifyContent: 'space-between',
                borderRadius: 28,
                border: '1px solid rgba(255,255,255,0.08)',
                background:
                  'linear-gradient(180deg, rgba(24,24,27,0.85) 0%, rgba(9,9,11,0.92) 100%)',
                padding: '24px 20px 20px',
                flexShrink: 0,
              }}
            >
              {/* 420:580 原比例完整形象 */}
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={avatarDataUrl}
                alt="青砚"
                width={154}
                height={213}
                style={{
                  width: 154,
                  height: 213,
                  objectFit: 'contain',
                }}
              />

              <div
                style={{
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  gap: 4,
                  borderTop: '1px solid rgba(255,255,255,0.07)',
                  paddingTop: 12,
                  width: '100%',
                }}
              >
                <span
                  style={{
                    fontFamily: '"Noto Serif SC"',
                    fontWeight: 600,
                    fontSize: 20,
                    color: '#f4f4f5',
                    letterSpacing: '0.12em',
                  }}
                >
                  青砚
                </span>
                <span
                  style={{
                    fontFamily: '"Geist Mono"',
                    fontSize: 10,
                    letterSpacing: '0.18em',
                    color: '#71717a',
                  }}
                >
                  QINGYAN · AI COMPANION
                </span>
              </div>
            </div>
          </div>

          {/* 底部极简信息条 */}
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              borderTop: '1px solid rgba(255,255,255,0.07)',
              paddingTop: 20,
              fontFamily: '"Geist Mono"',
              fontSize: 13,
              letterSpacing: '0.16em',
            }}
          >
            <span style={{ color: '#52525b' }}>PGD618.STUDIO · NEXT.JS · FASTAPI · MEMOS</span>
            <span style={{ color: '#a1a1aa' }}>pgdream.cn</span>
          </div>
        </div>
      </div>
    ),
    {
      ...OG_IMAGE_SIZE,
      fonts: [
        {
          name: 'Noto Serif SC',
          data: serifFont,
          weight: 600,
          style: 'normal',
        },
        {
          name: 'Noto Sans SC',
          data: sansFont,
          weight: 400,
          style: 'normal',
        },
        {
          name: 'Geist Mono',
          data: monoFont,
          weight: 400,
          style: 'normal',
        },
      ],
    }
  )
}
