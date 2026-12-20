import { cookies } from 'next/headers'
import { redirect } from 'next/navigation'
import { getRoleFromCookies } from '@/server/auth'
import { getPrivateAppViews } from '@/server/privateApps'
import { AdminDashboardClient } from './AdminDashboardClient'

export default async function AdminDashboardPage() {
  const cookieStore = await cookies()
  const role = await getRoleFromCookies(cookieStore)

  if (role !== 'owner') {
    redirect('/admin/login')
  }

  const privateApps = getPrivateAppViews()
  const memosConfigured = Boolean(
    process.env.PRIVATE_MEMOS_URL?.trim() && process.env.PRIVATE_MEMOS_TOKEN?.trim()
  )
  const beecountConfigured = Boolean(
    process.env.PRIVATE_BEECOUNT_URL?.trim() && process.env.PRIVATE_BEECOUNT_TOKEN?.trim()
  )

  return (
    <AdminDashboardClient
      privateApps={privateApps}
      memosConfigured={memosConfigured}
      beecountConfigured={beecountConfigured}
    />
  )
}
