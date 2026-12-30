import { readdirSync, readFileSync, statSync } from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { PayloadTooLargeError, readBoundedText } from './requestBody'
import nextConfig from '../../next.config.mjs'

function collectSourceFiles(dir: string, excludePrefixes: string[] = []): string[] {
  const results: string[] = []
  for (const entry of readdirSync(dir)) {
    const fullPath = path.join(dir, entry)
    const rel = path.relative(process.cwd(), fullPath)
    if (excludePrefixes.some(prefix => rel.startsWith(prefix))) {
      continue
    }
    const stat = statSync(fullPath)
    if (stat.isDirectory()) {
      results.push(...collectSourceFiles(fullPath, excludePrefixes))
    } else if (/\.(ts|tsx|js|mjs)$/.test(entry) && !entry.endsWith('.test.ts') && !entry.endsWith('.test.tsx')) {
      results.push(fullPath)
    }
  }
  return results
}

describe('客户端代码隐私基线与安全配置回归测试（M-01 / M-04 / M-05）', () => {
  it('M-01: 客户端可触达源码（含 admin 客户端组件与公开页面）零硬编码非 www 私有 pgdream.cn 子域', () => {
    const srcRoot = path.join(process.cwd(), 'src')
    const clientReachableFiles = collectSourceFiles(srcRoot, [
      path.join('src', 'server'),
      path.join('src', 'app', 'api'),
    ])

    expect(clientReachableFiles.length).toBeGreaterThan(20)

    const violations: string[] = []
    const subdomainRe = /[a-z0-9-]+(?:\.[a-z0-9-]+)*\.pgdream\.cn/gi

    for (const file of clientReachableFiles) {
      const content = readFileSync(file, 'utf8')
      const matches = content.match(subdomainRe) ?? []
      for (const host of matches) {
        if (host.toLowerCase() !== 'www.pgdream.cn') {
          violations.push(`${path.relative(process.cwd(), file)}: ${host}`)
        }
      }
    }

    expect(violations).toEqual([])
  })

  it('M-04: readBoundedText 在分块传输无 Content-Length 时超限立即中断并抛出 PayloadTooLargeError', async () => {
    let chunksPulled = 0
    const encoder = new TextEncoder()
    const stream = new ReadableStream<Uint8Array>({
      pull(controller) {
        chunksPulled += 1
        controller.enqueue(encoder.encode('x'.repeat(1024)))
        if (chunksPulled >= 20) {
          controller.close()
        }
      },
    })

    const req = new Request('https://www.pgdream.cn/api/chat', {
      method: 'POST',
      body: stream,
      // @ts-expect-error Node fetch duplex option for streaming request body
      duplex: 'half',
    })

    await expect(readBoundedText(req, 2500)).rejects.toBeInstanceOf(PayloadTooLargeError)
    // 超过 2500B（第 3 块即 3072B）后应立即取消，不应拉满全部 20 块
    expect(chunksPulled).toBeLessThanOrEqual(4)
  })

  it('M-05: next.config.mjs 安全响应头收紧 CSP 并通过 /api/:path* 覆盖 /api/music/now-playing 的 CORP 头', async () => {
    expect(typeof nextConfig.headers).toBe('function')
    const rules = await nextConfig.headers!()

    const globalRule = rules.find(r => r.source === '/:path*')
    expect(globalRule).toBeDefined()
    const globalHeaders = new Map(globalRule!.headers.map(h => [h.key, h.value]))
    const csp = globalHeaders.get('Content-Security-Policy') ?? ''
    expect(csp).toContain("object-src 'none'")
    expect(csp).toContain("frame-src 'none'")
    expect(csp).toContain("frame-ancestors 'none'")
    expect(csp).toContain("worker-src 'self'")
    expect(csp).toContain("manifest-src 'self'")
    expect(globalHeaders.get('X-Frame-Options')).toBe('DENY')
    expect(globalHeaders.get('X-Content-Type-Options')).toBe('nosniff')
    expect(globalHeaders.get('X-Permitted-Cross-Domain-Policies')).toBe('none')
    expect(globalHeaders.get('Cross-Origin-Opener-Policy')).toBe('same-origin')

    const apiRule = rules.find(r => r.source === '/api/:path*')
    expect(apiRule).toBeDefined()
    const apiHeaders = new Map(apiRule!.headers.map(h => [h.key, h.value]))
    expect(apiHeaders.get('Cross-Origin-Resource-Policy')).toBe('same-origin')
    expect(apiHeaders.get('X-Robots-Tag')).toBe('noindex, nofollow')
    // /api/:path* 不得覆盖 SSE /api/chat 的独立 Cache-Control
    expect(apiHeaders.has('Cache-Control')).toBe(false)
  })
})
