import { cookies } from 'next/headers'
import { redirect } from 'next/navigation'
import { getRoleFromCookies } from '@/server/auth'
import { AdminMemoriesClient } from '@/features/admin/components/AdminMemoriesClient'

export default async function AdminMemoriesPage() {
  const cookieStore = await cookies()
  const role = await getRoleFromCookies(cookieStore)

  if (role !== 'owner') {
    redirect('/admin/login')
  }

  return <AdminMemoriesClient />
}
