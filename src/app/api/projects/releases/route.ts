import { NextResponse } from 'next/server'
import { getActiveProjectReleases } from '@/server/githubReleases'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

export async function GET() {
  try {
    const releases = await getActiveProjectReleases()
    return NextResponse.json(
      { releases },
      {
        headers: {
          // 浏览器不缓存（刷新即重验证），Vercel 边缘节点缓存 60s 兼顾实时性与抗突发流量
          'Cache-Control': 'public, max-age=0, s-maxage=60, stale-while-revalidate=60',
        },
      }
    )
  } catch (error) {
    console.error('Failed to fetch project releases:', error)
    return NextResponse.json(
      { releases: {} },
      { status: 200, headers: { 'Cache-Control': 'no-store' } }
    )
  }
}
