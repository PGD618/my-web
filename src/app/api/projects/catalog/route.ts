import { NextResponse } from 'next/server'
import {
  projects,
  type ProjectReleaseInfo,
  type ProjectUpstreamSource,
} from '@/data/projects'
import { site } from '@/data/site'
import { getActiveProjectReleases } from '@/server/githubReleases'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

export interface ProjectCatalogEntry {
  id: string
  title: string
  subtitle: string
  description: string
  category: (typeof projects)[number]['category']
  status: (typeof projects)[number]['status']
  maintenance: (typeof projects)[number]['maintenance']
  archivedNote?: string
  basedOn?: ProjectUpstreamSource[]
  attributionNote?: string
  deploymentNote?: string
  tags: string[]
  year: string
  featured: boolean
  homeFeatured: boolean
  path: string
  url: string
  githubRepo?: string
  links: Array<{ label: string; url: string }>
  askPrompt: string
  detail?: (typeof projects)[number]['detail']
  release: ProjectReleaseInfo | null
}

/**
 * 权威公开项目目录接口（单一真相源）：
 * 整合 `src/data/projects.ts` 静态定义与服务端缓存的最新 GitHub Release 元数据，
 * 供 my-web-agent 等下游服务实时读取，消除多仓库手工双维护。
 */
export async function GET() {
  let releases: Record<string, ProjectReleaseInfo> = {}
  try {
    releases = await getActiveProjectReleases()
  } catch (error) {
    console.error('Failed to enrich project catalog with live releases:', error)
  }

  const items: ProjectCatalogEntry[] = projects.map(project => {
    const path = `/projects?id=${encodeURIComponent(project.id)}`
    const release =
      project.maintenance === 'active'
        ? (releases[project.id] ?? project.fallbackRelease ?? null)
        : null

    return {
      id: project.id,
      title: project.title,
      subtitle: project.subtitle,
      description: project.description,
      category: project.category,
      status: project.status,
      maintenance: project.maintenance,
      ...(project.archivedNote ? { archivedNote: project.archivedNote } : {}),
      ...(project.basedOn?.length
        ? { basedOn: project.basedOn.map(({ name, url, label }) => ({ name, url, ...(label ? { label } : {}) })) }
        : {}),
      ...(project.attributionNote ? { attributionNote: project.attributionNote } : {}),
      ...(project.deploymentNote ? { deploymentNote: project.deploymentNote } : {}),
      tags: project.tags,
      year: project.year,
      featured: Boolean(project.featured),
      homeFeatured: Boolean(project.homeFeatured),
      path,
      url: `${site.url}${path}`,
      ...(project.githubRepo ? { githubRepo: project.githubRepo } : {}),
      links: project.links.map(({ label, url }) => ({ label, url })),
      askPrompt: project.askPrompt,
      ...(project.detail ? { detail: project.detail } : {}),
      release,
    }
  })

  return NextResponse.json(
    {
      siteUrl: site.url,
      generatedAt: new Date().toISOString(),
      projects: items,
    },
    {
      headers: {
        'Cache-Control': 'public, max-age=0, s-maxage=60, stale-while-revalidate=60',
      },
    }
  )
}
