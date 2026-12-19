// 仅在服务端运行：按 projects.ts 白名单拉取积极维护中公开仓库的最新 GitHub Release。
// 严格只返回版本发布信息（版本号、动态更新要点、安装包下载链接），绝不暴露 Star 数或 commit 流水，
// 也不接受客户端传入任意仓库名（零 SSRF 风险）。

import {
  projects,
  type ProjectReleaseAsset,
  type ProjectReleaseInfo,
} from '@/data/projects'

const CACHE_TTL_MS = 5 * 60 * 1000
const FETCH_TIMEOUT_MS = 4000

interface CacheEntry {
  expiresAt: number
  data: Record<string, ProjectReleaseInfo>
}

let cachedReleases: CacheEntry | null = null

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

/**
 * 从 GitHub Release Markdown 正文中自动提取更新要点与简短进度摘要：
 * - 自动过滤「安装包说明 / 完整变更对比 / 分割线之后」的模板尾注；
 * - 提取前 5 条功能/优化亮点供详情页展示，同时拼出简洁单行摘要供卡片跟踪最新进度。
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
    // 遇到分割线或安装包说明区块即停止，避免把固定下载模板混入更新亮点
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

  // 非列表型 Release 正文：回退清洗为单行摘要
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

  // 1. 优先读取正式发布的 Latest Release（含动态更新说明与各平台下载产物）
  try {
    const res = await fetch(`https://api.github.com/repos/${repo}/releases/latest`, {
      headers,
      signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
      next: { revalidate: 300 },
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
    // 降级到 tag 或静态兜底
  }

  // 2. 若尚未正式 Publish Release，回退读取最新 Git Tag
  try {
    const tagRes = await fetch(`https://api.github.com/repos/${repo}/tags?per_page=1`, {
      headers,
      signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
      next: { revalidate: 300 },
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
 */
export async function getActiveProjectReleases(
  now: number = Date.now()
): Promise<Record<string, ProjectReleaseInfo>> {
  if (cachedReleases && now < cachedReleases.expiresAt) {
    return cachedReleases.data
  }

  const targets = projects.filter(
    p => p.maintenance === 'active' && (p.githubRepo || p.fallbackRelease)
  )

  const entries = await Promise.all(
    targets.map(async project => {
      if (!project.githubRepo) {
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
}
