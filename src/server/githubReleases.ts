// 仅在服务端运行：按 projects.ts 白名单拉取积极维护中公开仓库的最新 GitHub Release。
// 严格只返回版本发布信息（版本号、动态更新要点、安装包下载链接），绝不暴露 Star 数或 commit 流水，
// 也不接受客户端传入任意仓库名（零 SSRF 风险）。
//
// 抗限流策略：
// 1. 优先查 GitHub REST API `/releases/latest`（可拿到直链安装包 assets）；
// 2. 当共享出口 IP 触发 `api.github.com` 匿名 60/h 限流（403/429）时，自动无缝回退到无 API 限流的
//    官方 `https://github.com/{repo}/releases.atom`，确保新版本与更新说明始终在 1 分钟内自动同步。

import {
  projects,
  type ProjectReleaseAsset,
  type ProjectReleaseInfo,
} from '@/data/projects'

const CACHE_TTL_MS = 60 * 1000
const FETCH_TIMEOUT_MS = 4500

interface CacheEntry {
  expiresAt: number
  data: Record<string, ProjectReleaseInfo>
}

let cachedReleases: CacheEntry | null = null
let inflightReleases: Promise<Record<string, ProjectReleaseInfo>> | null = null

/** 仅供单元测试重置内存缓存使用 */
export function clearReleasesCache(): void {
  cachedReleases = null
  inflightReleases = null
}

export function detectAssetPlatform(filename: string): ProjectReleaseAsset['platform'] {
  const lower = filename.toLowerCase()
  if (lower.endsWith('.exe') || lower.endsWith('.msi')) return 'Windows'
  if (lower.endsWith('.dmg')) return 'macOS'
  if (lower.endsWith('.deb') || lower.endsWith('.rpm') || lower.endsWith('.appimage')) return 'Linux'
  return 'Other'
}

export function formatAssetLabel(filename: string, platform: ProjectReleaseAsset['platform']): string {
  const lower = filename.toLowerCase()
  if (platform === 'Windows') {
    if (lower.endsWith('.exe')) return 'Windows (.exe)'
    if (lower.endsWith('.msi')) return 'Windows (.msi)'
  }
  if (platform === 'macOS') {
    if (lower.includes('aarch64') || lower.includes('arm64')) return 'macOS (Apple Silicon)'
    if (lower.includes('x64') || lower.includes('x86_64')) return 'macOS (Intel)'
    return 'macOS (.dmg)'
  }
  if (platform === 'Linux') {
    if (lower.endsWith('.deb')) return 'Linux (.deb)'
    if (lower.endsWith('.rpm')) return 'Linux (.rpm)'
    if (lower.endsWith('.appimage')) return 'Linux (.AppImage)'
  }
  return platform
}

function stripInlineMarkdown(line: string): string {
  return line
    .replace(/\*\*([^*]+)\*\*/g, '$1')
    .replace(/`([^`]+)`/g, '$1')
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
    .trim()
}

function decodeHtmlEntities(raw: string): string {
  return raw
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&amp;/g, '&')
}

function stripHtmlTags(html: string): string {
  return html.replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim()
}

/**
 * 从 GitHub Release Markdown 正文中自动提取更新要点与简短进度摘要：
 * - 自动过滤「安装包说明 / 完整变更对比 / 分割线之后」的模板尾注；
 * - 提取前 5 条功能/优化/修复亮点供详情页展示，同时拼出简洁单行摘要供卡片跟踪最新进度。
 */
export function parseReleaseNotes(
  body: string | undefined,
  fallbackSummary = '',
  fallbackHighlights: string[] = []
): { summary: string; highlights: string[] } {
  if (!body?.trim()) {
    return { summary: fallbackSummary, highlights: fallbackHighlights }
  }

  const lines = body.replace(/\r\n/g, '\n').split('\n')
  const bullets: string[] = []
  const shortTitles: string[] = []

  for (const rawLine of lines) {
    const line = rawLine.trim()
    if (!line) continue
    if (/^-{3,}$/.test(line) || /^#+\s*.*(安装包|下载说明|assets|full changelog)/i.test(line)) {
      break
    }
    if (/^(\*\*完整变更对比\*\*|full changelog)/i.test(line)) {
      break
    }
    if (/^#{1,6}\s+/.test(line)) {
      continue
    }

    const bulletMatch = line.match(/^[-*]\s+(.+)$/)
    if (bulletMatch) {
      const rawItem = bulletMatch[1].trim()
      const boldLead = rawItem.match(/^\*\*([^*]+)\*\*/)?.[1]?.trim()
      const clean = stripInlineMarkdown(rawItem)
      if (clean) {
        bullets.push(clean)
        shortTitles.push(boldLead || clean.split(/[：:。]/)[0].slice(0, 26))
      }
    }
  }

  if (bullets.length > 0) {
    const highlights = bullets.slice(0, 5)
    const leadSummary = shortTitles.slice(0, 4).join(' · ')
    const summary = leadSummary.length > 140 ? `${leadSummary.slice(0, 137)}…` : leadSummary
    return { summary, highlights }
  }

  const plain = lines
    .map(l => stripInlineMarkdown(l.replace(/^#+\s*/, '')))
    .filter(l => l && !/^-{3,}$/.test(l))
    .join(' · ')
  if (!plain) {
    return { summary: fallbackSummary, highlights: fallbackHighlights }
  }
  return {
    summary: plain.length > 180 ? `${plain.slice(0, 177)}…` : plain,
    highlights: [],
  }
}

function isPrereleaseEntry(tagName: string, title: string): boolean {
  return (
    /-(alpha|beta|rc|pre|preview|dev|canary|nightly)([.\-_]?\d+)?$/i.test(tagName) ||
    /\b(pre-?release|alpha|beta|rc\.?\d+)\b/i.test(title)
  )
}

function parseAtomEntry(entry: string, repo: string): ProjectReleaseInfo | null {
  const linkHref = entry.match(/<link[^>]*href="([^"]+)"/)?.[1]
  const tagFromLink = linkHref?.match(/\/releases\/tag\/([^/?#"]+)/)?.[1]
  const tagFromId = entry.match(/<id>[^<]*\/([^/<]+)<\/id>/)?.[1]
  const tagName = tagFromLink ? decodeURIComponent(tagFromLink) : tagFromId
  if (!tagName) return null

  const titleRaw = entry.match(/<title[^>]*>([\s\S]*?)<\/title>/)?.[1] ?? tagName
  const name = decodeHtmlEntities(titleRaw).trim() || tagName
  const updated = entry.match(/<updated>([^<]+)<\/updated>/)?.[1]?.slice(0, 10)
  const contentEscaped = entry.match(/<content[^>]*>([\s\S]*?)<\/content>/)?.[1] ?? ''
  const html = decodeHtmlEntities(contentEscaped)

  // 截取 <hr> 或「安装包说明 / Assets / Full Changelog」之前的更新主体（兼容标题内嵌套 <g-emoji>/<a> 等标签）
  const cutByHr = html.split(/<hr\s*\/?>/i)[0] ?? html
  const cutByAssetsHeading =
    cutByHr.split(
      /<h[1-6][^>]*>(?:(?!<\/h[1-6]>)[\s\S])*(安装包|下载说明|assets|full changelog)(?:(?!<\/h[1-6]>)[\s\S])*<\/h[1-6]>/i
    )[0] ?? cutByHr

  const bullets: string[] = []
  const shortTitles: string[] = []
  const liRegex = /<li>([\s\S]*?)<\/li>/gi
  let m: RegExpExecArray | null
  while ((m = liRegex.exec(cutByAssetsHeading)) !== null) {
    const inner = m[1]
    const strongLead = inner.match(/<strong>([\s\S]*?)<\/strong>/i)?.[1]
    const clean = stripHtmlTags(inner)
    if (clean) {
      bullets.push(clean)
      shortTitles.push(
        strongLead ? stripHtmlTags(strongLead) : clean.split(/[：:。]/)[0].slice(0, 26)
      )
    }
  }

  const highlights = bullets.slice(0, 5)
  const leadSummary = shortTitles.slice(0, 4).join(' · ')
  const fallbackPlain = stripHtmlTags(
    cutByAssetsHeading.replace(/<h[1-6][^>]*>[\s\S]*?<\/h[1-6]>/gi, '')
  )
  const summary =
    leadSummary.length > 0
      ? leadSummary.length > 140
        ? `${leadSummary.slice(0, 137)}…`
        : leadSummary
      : fallbackPlain.slice(0, 180)

  return {
    tagName,
    name,
    publishedAt: updated,
    summary,
    highlights,
    htmlUrl: linkHref || `https://github.com/${repo}/releases/tag/${encodeURIComponent(tagName)}`,
    assets: [],
    source: 'release',
  }
}

/**
 * 解析 GitHub 官方 `releases.atom` XML：
 * - 不走 api.github.com，不受匿名 60 req/hr 出口 IP 限流影响；
 * - 默认跳过 pre-release 条目，优先选择首个正式稳定版（与 `/releases/latest` 行为一致）。
 */
export function parseReleasesAtom(
  xml: string,
  repo: string,
  options: { includePrereleases?: boolean } = {}
): ProjectReleaseInfo | null {
  const entryRegex = /<entry>([\s\S]*?)<\/entry>/g
  let match: RegExpExecArray | null
  while ((match = entryRegex.exec(xml)) !== null) {
    const parsed = parseAtomEntry(match[1], repo)
    if (!parsed) continue
    if (!options.includePrereleases && isPrereleaseEntry(parsed.tagName, parsed.name)) {
      continue
    }
    return parsed
  }
  return null
}

export function summarizeReleaseBody(body: string | undefined, fallback: string): string {
  return parseReleaseNotes(body, fallback).summary
}

function buildGithubHeaders(): HeadersInit {
  const headers: Record<string, string> = {
    Accept: 'application/vnd.github+json',
    'User-Agent': 'PGD618-Studio-Hub',
  }
  const token = process.env.GITHUB_TOKEN?.trim()
  if (token) {
    headers.Authorization = `Bearer ${token}`
  }
  return headers
}

interface RawGitHubRelease {
  tag_name?: string
  name?: string
  published_at?: string
  body?: string
  html_url?: string
  assets?: Array<{
    name?: string
    browser_download_url?: string
    size?: number
  }>
}

interface RawGitHubTag {
  name?: string
}

async function fetchRepoRelease(
  repo: string,
  fallback?: ProjectReleaseInfo
): Promise<ProjectReleaseInfo | null> {
  const headers = buildGithubHeaders()

  // 1. 优先读取 GitHub REST API `/releases/latest`（带直链下载产物）
  try {
    const res = await fetch(`https://api.github.com/repos/${repo}/releases/latest`, {
      headers,
      next: { revalidate: 60 },
      signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
    })

    if (res.ok) {
      const data = (await res.json()) as RawGitHubRelease
      if (data.tag_name) {
        const assets: ProjectReleaseAsset[] = (data.assets ?? [])
          .filter(a => typeof a.name === 'string' && typeof a.browser_download_url === 'string')
          .map(a => {
            const name = a.name as string
            const platform = detectAssetPlatform(name)
            return {
              name,
              url: a.browser_download_url as string,
              size: typeof a.size === 'number' ? a.size : 0,
              platform,
              label: formatAssetLabel(name, platform),
            }
          })
          .filter(a => a.platform !== 'Other')

        const { summary, highlights } = parseReleaseNotes(
          data.body,
          fallback?.summary ?? '',
          fallback?.highlights ?? []
        )

        return {
          tagName: data.tag_name,
          name: data.name?.trim() || data.tag_name,
          publishedAt: data.published_at?.slice(0, 10),
          summary,
          highlights,
          htmlUrl: data.html_url || `https://github.com/${repo}/releases`,
          assets,
          source: 'release',
        }
      }
    }
  } catch {
    // 降级到无 API 限流的 releases.atom
  }

  // 2. 无 API 限流官方 Atom Feed（解决 Vercel / 云服务器共享 IP 触发 api.github.com 403 限流）
  try {
    const atomRes = await fetch(`https://github.com/${repo}/releases.atom`, {
      headers: { 'User-Agent': 'PGD618-Studio-Hub' },
      next: { revalidate: 60 },
      signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
    })
    if (atomRes.ok) {
      const xml = await atomRes.text()
      const parsed = parseReleasesAtom(xml, repo)
      if (parsed) {
        return parsed
      }
    }
  } catch {
    // 继续尝试 tags 或静态兜底
  }

  // 3. 若尚未正式 Publish Release，回退读取最新 Git Tag
  try {
    const tagRes = await fetch(`https://api.github.com/repos/${repo}/tags?per_page=1`, {
      headers,
      next: { revalidate: 60 },
      signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
    })
    if (tagRes.ok) {
      const tags = (await tagRes.json()) as RawGitHubTag[]
      const latestTag = tags[0]?.name
      if (latestTag) {
        const matchesFallback = fallback?.tagName === latestTag
        return {
          tagName: latestTag,
          name: matchesFallback ? fallback.name : latestTag,
          publishedAt: matchesFallback ? fallback.publishedAt : undefined,
          summary: matchesFallback ? fallback.summary : '',
          highlights: matchesFallback ? fallback.highlights : [],
          htmlUrl: `https://github.com/${repo}/releases`,
          assets: [],
          source: 'tag',
        }
      }
    }
  } catch {
    // ignore and use fallback
  }

  return fallback ?? null
}

/**
 * 聚合所有「维护中且声明了 githubRepo / fallbackRelease」项目的 Release 信息。
 * 内置 singleflight 并发去重，缓存过期瞬间多并发请求仅触发一次上游拉取。
 */
export async function getActiveProjectReleases(
  now: number = Date.now()
): Promise<Record<string, ProjectReleaseInfo>> {
  if (cachedReleases && now < cachedReleases.expiresAt) {
    return cachedReleases.data
  }

  if (inflightReleases) {
    return inflightReleases
  }

  const task = (async () => {
    const targets = projects.filter(
      p =>
        p.maintenance === 'active' &&
        ((p.githubRepo && p.trackReleases !== false) || p.fallbackRelease)
    )

    const entries = await Promise.all(
      targets.map(async project => {
        if (!project.githubRepo || project.trackReleases === false) {
          return [project.id, project.fallbackRelease ?? null] as const
        }
        const info = await fetchRepoRelease(project.githubRepo, project.fallbackRelease)
        return [project.id, info] as const
      })
    )

    const data: Record<string, ProjectReleaseInfo> = {}
    for (const [id, info] of entries) {
      if (info) {
        data[id] = info
      }
    }

    cachedReleases = {
      expiresAt: now + CACHE_TTL_MS,
      data,
    }
    return data
  })().finally(() => {
    inflightReleases = null
  })

  inflightReleases = task
  return task
}
