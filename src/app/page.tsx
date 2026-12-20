import HomePage from '@/features/home/components/HomePage'
import { getActiveProjectReleases } from '@/server/githubReleases'

export const revalidate = 60

export default async function Page() {
  const initialReleases = await getActiveProjectReleases().catch(() => ({}))
  return <HomePage initialReleases={initialReleases} />
}
