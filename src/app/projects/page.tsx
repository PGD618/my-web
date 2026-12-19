import { Suspense } from 'react'
import type { Metadata } from 'next'
import ProjectsPage from '@/features/projects/ProjectsPage'

export const metadata: Metadata = {
  title: 'Projects',
  description: '精选作品与独立模块 — 持续维护的主力开源器物、实习实践与归档项目全览。',
  openGraph: {
    title: 'Projects · 构建与实验场',
    description: 'PGD Studio、金丝楠音乐、万境千寻实习项目与归档作品全览。',
    url: '/projects',
  },
}

export default function Page() {
  return (
    <Suspense fallback={<div className="h-full bg-zinc-950" aria-busy="true" />}>
      <ProjectsPage />
    </Suspense>
  )
}
