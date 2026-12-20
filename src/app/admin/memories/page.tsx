import type { Metadata } from 'next'
import { cookies } from 'next/headers'
import { redirect } from 'next/navigation'
import { getRoleFromCookies } from '@/server/auth'
import { AdminMemoriesClient } from '@/features/admin/components/AdminMemoriesClient'

export const metadata: Metadata = {
  title: '青砚记忆库',
  robots: { index: false, follow: false },
}

export default async function AdminMemoriesPage() {
  const cookieStore = await cookies()
  const role = await getRoleFromCookies(cookieStore)

  if (role !== 'owner') {
    redirect('/admin/login')
  }

  return <AdminMemoriesClient />
}
