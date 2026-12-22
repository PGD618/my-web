import { NextResponse } from 'next/server'
import { experiences } from '@/data/experiences'
import {
  contacts,
  getBeijingYear,
  getProfileHobbies,
  getProfileStats,
  goals,
  personality,
  tags,
} from '@/data/profile'
import {
  projects,
  type ProjectReleaseInfo,
  type ProjectUpstreamSource,
} from '@/data/projects'
import { site } from '@/data/site'
import { PUBLIC_SITE_ROUTES } from '@/data/siteRoutes'
import { getActiveProjectReleases } from '@/server/githubReleases'
import { getPublicMemos, type PublicMemoItem } from '@/server/publicMemos'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

const MAX_RECENT_PUBLIC_NOTES = 5
const MAX_NOTE_EXCERPT_CHARS = 180
const CACHE_CONTROL_HEADER = 'public, s-maxage=120, stale-while-revalidate=300'

export interface PublicSiteContextPayload {
  version: 1
  generatedAt: string
  site: {
    name: string
    title: string
    url: string
    description: string
  }
  routes: Array<{
    path: string
    title: string
    description: string
  }>
  about: {
    name: string
    handle: string
    summary: string
    path: '/about'
    tags: string[]
    highlights: Array<{ value: string; label: string; note: string }>
    personality: Array<{ label: string; value: string }>
    hobbies: Array<{ title: string; en: string; items: string[] }>
    goals: string[]
    links: Array<{ label: string; value: string; meta: string; url?: string }>
  }
  experience: {
    summary: string
    path: '/experience'
    items: Array<{
      id: string
      period: string
      current: boolean
      type: (typeof experiences)[number]['type']
      role: string
      org: string
      orgDesc?: string
      description: string
      highlights: string[]
      tags: string[]
    }>
  }
  projects: Array<{
    id: string
    title: string
    subtitle: string
    summary: string
    category: (typeof projects)[number]['category']
    status: (typeof projects)[number]['status']
    maintenance: (typeof projects)[number]['maintenance']
    archivedNote?: string
    basedOn?: ProjectUpstreamSource[]
    deploymentNote?: string
    year: string
    featured: boolean
    tags: string[]
    path: string
    anchorPath: string
    url: string
    links: Array<{ label: string; url: string }>
    latestRelease: {
      tagName: string
      publishedAt: string | null
      summary: string
    } | null
  }>
  recentPublicNotes: Array<{
    id: string
    excerpt: string
    publishedAt: string | null
    tags: string[]
    location: string | null
  }>
}

function buildMemoExcerpt(memo: PublicMemoItem): string {
  const normalized = memo.content.replace(/\s+/g, ' ').trim()
  if (!normalized) {
    return memo.images.length > 0 ? '[图片随记]' : ''
  }
  const chars = Array.from(normalized)
  if (chars.length <= MAX_NOTE_EXCERPT_CHARS) {
    return normalized
  }
  return `${chars.slice(0, MAX_NOTE_EXCERPT_CHARS - 1).join('')}…`
}

/**
 * 公开全站只读聚合接口（供青砚等下游服务感知全站公开信息）：
 * - 严格只读取公开静态模块与匿名只读源（getPublicMemos / getActiveProjectReleases）；
 * - 绝不触碰 /admin、私密随记、BeeCount 财务数据或任何环境变量密钥。
 */
export async function GET() {
  const [releasesResult, memosResult] = await Promise.allSettled([
    getActiveProjectReleases(),
    getPublicMemos(),
  ])

  const releases: Record<string, ProjectReleaseInfo> =
    releasesResult.status === 'fulfilled' ? releasesResult.value : {}

  const publicMemoItems: PublicMemoItem[] =
    memosResult.status === 'fulfilled' && memosResult.value.configured
      ? memosResult.value.items
      : []

  const currentYear = getBeijingYear()

  const payload: PublicSiteContextPayload = {
    version: 1,
    generatedAt: new Date().toISOString(),
    site: {
      name: site.siteName,
      title: site.title,
      url: site.url,
      description: site.description,
    },
    routes: PUBLIC_SITE_ROUTES.map(({ path, title, description }) => ({
      path,
      title,
      description,
    })),
    about: {
      name: '郭金波',
      handle: 'PGD618',
      summary:
        '山西大学软件工程大三在读，专注全栈工程、AI Agent 应用与具身智能系统实践，也在代码之外认真体会日常。',
      path: '/about',
      tags: [...tags],
      highlights: getProfileStats(currentYear).map(({ value, label, note }) => ({
        value,
        label,
        note,
      })),
      personality: personality.map(({ label, value }) => ({ label, value })),
      hobbies: getProfileHobbies(currentYear).map(({ title, en, items }) => ({
        title,
        en,
        items: [...items],
      })),
      goals: [...goals],
      links: contacts.map(contact => ({
        label: contact.label,
        value: contact.value,
        meta: contact.meta,
        ...(contact.kind === 'link' ? { url: contact.href } : {}),
      })),
    },
    experience: {
      summary: `共 ${experiences.length} 段公开履历，涵盖具身智能机器人 FDE（前线部署）实习、AI Agent 平台全栈研发实习、校园技术社区与软件工程本科背景。`,
      path: '/experience',
      items: experiences.map(exp => ({
        id: exp.id,
        period: exp.period,
        current: Boolean(exp.current),
        type: exp.type,
        role: exp.role,
        org: exp.org,
        ...(exp.orgDesc ? { orgDesc: exp.orgDesc } : {}),
        description: exp.description,
        highlights: [...exp.highlights],
        tags: [...exp.tags],
      })),
    },
    projects: projects.map(project => {
      const path = `/projects?id=${encodeURIComponent(project.id)}`
      const anchorPath = `/projects#${project.id}`
      const release =
        project.maintenance === 'active'
          ? (releases[project.id] ?? project.fallbackRelease ?? null)
          : null

      return {
        id: project.id,
        title: project.title,
        subtitle: project.subtitle,
        summary: project.description,
        category: project.category,
        status: project.status,
        maintenance: project.maintenance,
        ...(project.archivedNote ? { archivedNote: project.archivedNote } : {}),
        ...(project.basedOn?.length
          ? {
              basedOn: project.basedOn.map(({ name, url, label }) => ({
                name,
                url,
                ...(label ? { label } : {}),
              })),
            }
          : {}),
        ...(project.deploymentNote ? { deploymentNote: project.deploymentNote } : {}),
        year: project.year,
        featured: Boolean(project.featured),
        tags: [...project.tags],
        path,
        anchorPath,
        url: `${site.url}${path}`,
        links: project.links.map(({ label, url }) => ({ label, url })),
        latestRelease: release
          ? {
              tagName: release.tagName,
              publishedAt: release.publishedAt ?? null,
              summary: release.summary,
            }
          : null,
      }
    }),
    recentPublicNotes: publicMemoItems.slice(0, MAX_RECENT_PUBLIC_NOTES).map(memo => ({
      id: memo.id,
      excerpt: buildMemoExcerpt(memo),
      publishedAt: memo.createTime ?? memo.updateTime ?? null,
      tags: [...memo.tags],
      location: memo.location,
    })),
  }

  return NextResponse.json(payload, {
    headers: {
      'Cache-Control': CACHE_CONTROL_HEADER,
    },
  })
}
