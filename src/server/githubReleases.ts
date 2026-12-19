// 仅在服务端运行：按 projects.ts 白名单拉取积极维护中公开仓库的最新 GitHub Release。
// 严格只返回版本发布信息（版本号、更新摘要、安装包下载链接），绝不暴露 Star 数或 commit 流水，
// 也不接受客户端传入任意仓库名（零 SSRF 风险）。

import {
  projects,
  type ProjectReleaseAsset,
  type ProjectReleaseInfo,
} from '@/data/projects'

const CACHE_TTL_MS = 30 * 60 * 1000
const FETCH_TIMEOUT_MS = 4000

interface CacheEntry {
  expiresAt: number
  data: Record<string, ProjectReleaseInfo>
}

let cachedReleases: CacheEntry | null = null

export function detectAssetPlatform(filename: string): ProjectReleaseAsset['platform'] {
  const lower = filename.toLowerCase()
  if (lower.endsWith('.exe') || lower.endsWith('.msi')) return 'Windows'
  if (lower.endsWith('.dmg') || lower.endsWith('.app.tar.gz')) return 'macOS'
  if (lower.endsWith('.deb') || lower.endsWith('.rpm') || lower.endsWith('.appimage')) return 'Linux'
  return 'Other'
}

export function summarizeReleaseBody(body: string | undefined, fallback: string): string {
  if (!body) return fallback
  const cleaned = body
    .replace(/\r\n/g, '\n')
    .split('\n')
    .map(line => line.replace(/^#+\s*/, '').replace(/^[-*]\s*/, '').replace(/\*\*/g, '').trim())
    .filter(Boolean)
    .join(' · ')
  if (!cleaned) return fallback
  return cleaned.length > 220 ? `${cleaned.slice(0, 217)}…` : cleaned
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

  // 1. 优先读取正式发布的 Latest Release（含各平台下载产物）
  try {
    const res = await fetch(`https://api.github.com/repos/${repo}/releases/latest`, {
      headers,
      signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
      next: { revalidate: 1800 },
    })

    if (res.ok) {
      const data = (await res.json()) as RawGitHubRelease
      if (data.tag_name) {
        const assets: ProjectReleaseAsset[] = (data.assets ?? [])
          .filter(a => typeof a.name === 'string' && typeof a.browser_download_url === 'string')
          .map(a => ({
            name: a.name as string,
            url: a.browser_download_url as string,
            size: typeof a.size === 'number' ? a.size : 0,
            platform: detectAssetPlatform(a.name as string),
          }))
          .filter(a => a.platform !== 'Other')

        return {
          tagName: data.tag_name,
          name: data.name?.trim() || data.tag_name,
          publishedAt: data.published_at?.slice(0, 10),
          summary: summarizeReleaseBody(data.body, fallback?.summary ?? ''),
          htmlUrl: data.html_url || `https://github.com/${repo}/releases`,
          assets,
          source: 'release',
        }
      }
    }
  } catch {
    // 降级到 tag 或静态兜底，不影响主站渲染
  }

  // 2. 若尚未正式 Publish Release（例如仍为 Draft），回退读取最新 Git Tag
  try {
    const tagRes = await fetch(`https://api.github.com/repos/${repo}/tags?per_page=1`, {
      headers,
      signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
      next: { revalidate: 1800 },
    })
    if (tagRes.ok) {
      const tags = (await tagRes.json()) as RawGitHubTag[]
      const latestTag = tags[0]?.name
      if (latestTag) {
        return {
          tagName: latestTag,
          name: fallback?.tagName === latestTag ? fallback.name : `${latestTag}`,
          publishedAt: fallback?.tagName === latestTag ? fallback.publishedAt : undefined,
          summary: fallback?.summary ?? '',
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
