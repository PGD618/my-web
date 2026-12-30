const isProd = process.env.NODE_ENV === 'production'

// 公开页使用静态/ISR 渲染（export const revalidate），Next.js 需内联 hydration 引导脚本，
// 因此生产环境在 script-src 保留 'unsafe-inline'，同时收紧 frame-src / worker-src / manifest-src / object-src。
const cspDirectives = [
  "default-src 'self'",
  isProd
    ? "script-src 'self' 'unsafe-inline'"
    : "script-src 'self' 'unsafe-inline' 'unsafe-eval'",
  "style-src 'self' 'unsafe-inline'",
  isProd ? "img-src 'self' data: blob: https:" : "img-src 'self' data: blob: https: http:",
  "font-src 'self' data:",
  "connect-src 'self'",
  "media-src 'self'",
  "worker-src 'self'",
  "manifest-src 'self'",
  "object-src 'none'",
  "frame-src 'none'",
  "frame-ancestors 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  ...(isProd ? ['upgrade-insecure-requests'] : []),
].join('; ')

const commonSecurityHeaders = [
  { key: 'Content-Security-Policy', value: cspDirectives },
  { key: 'X-Frame-Options', value: 'DENY' },
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
  {
    key: 'Permissions-Policy',
    value: 'camera=(), microphone=(), geolocation=(), payment=(), usb=(), browsing-topics=()',
  },
  { key: 'Cross-Origin-Opener-Policy', value: 'same-origin' },
  { key: 'X-Permitted-Cross-Domain-Policies', value: 'none' },
  ...(isProd
    ? [{ key: 'Strict-Transport-Security', value: 'max-age=63072000; includeSubDomains' }]
    : []),
]

const privateAreaHeaders = [
  { key: 'Cache-Control', value: 'no-store, max-age=0' },
  { key: 'X-Robots-Tag', value: 'noindex, nofollow' },
  { key: 'Cross-Origin-Resource-Policy', value: 'same-origin' },
]

// 统一覆盖全部 /api/:path*（含 /api/music/now-playing、/api/notes/media/*、/api/chat 等），
// 不含 Cache-Control 以保留各路由（尤其是 SSE /api/chat 的 no-transform 与可缓存公开接口）的独立缓存策略。
const apiBaseHeaders = [
  { key: 'X-Robots-Tag', value: 'noindex, nofollow' },
  { key: 'Cross-Origin-Resource-Policy', value: 'same-origin' },
]

/** @type {import('next').NextConfig} */
const nextConfig = {
  poweredByHeader: false,
  reactCompiler: true,
  images: {
    formats: ['image/avif', 'image/webp'],
  },
  async headers() {
    return [
      {
        source: '/:path*',
        headers: commonSecurityHeaders,
      },
      {
        source: '/api/:path*',
        headers: apiBaseHeaders,
      },
      {
        source: '/admin/:path*',
        headers: privateAreaHeaders,
      },
      {
        source: '/api/admin/:path*',
        headers: privateAreaHeaders,
      },
    ]
  },
}

export default nextConfig
