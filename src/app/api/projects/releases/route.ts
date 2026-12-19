import { NextResponse } from 'next/server'
import { getActiveProjectReleases } from '@/server/githubReleases'

export const runtime = 'nodejs'

export async function GET() {
  try {
    const releases = await getActiveProjectReleases()
    return NextResponse.json(
      { releases },
      {
        headers: {
          'Cache-Control': 'public, s-maxage=1800, stale-while-revalidate=3600',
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
