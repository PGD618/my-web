import { cookies } from 'next/headers'
import { redirect } from 'next/navigation'
import { getRoleFromCookies } from '@/server/auth'
import AdminLoginPage from '@/features/admin/components/AdminLoginPage'

export default async function AdminLoginRoute() {
  const cookieStore = await cookies()
  const role = await getRoleFromCookies(cookieStore)

  if (role === 'owner') {
    redirect('/admin')
  }

  return <AdminLoginPage />
}
