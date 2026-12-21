import { Suspense } from 'react'
import type { Metadata } from 'next'
import ProjectsPage from '@/features/projects/ProjectsPage'
import { getActiveProjectReleases } from '@/server/githubReleases'

export const revalidate = 60

export const metadata: Metadata = {
  title: 'Projects',
  description: '精选作品与独立模块 — 持续维护的主力开源器物、原创自研与开源二创项目、实习实践与归档作品全览。',
  openGraph: {
    title: 'Projects · 构建与实验场',
    description: 'PGD Studio、金丝楠音乐、My Mail、Memos/BeeCount 开源二创与实习归档作品全览。',
    url: '/projects',
  },
}

export default async function Page() {
  const initialReleases = await getActiveProjectReleases().catch(() => ({}))

  return (
    <Suspense fallback={<div className="h-full bg-zinc-950" aria-busy="true" />}>
      <ProjectsPage initialReleases={initialReleases} />
    </Suspense>
  )
}
