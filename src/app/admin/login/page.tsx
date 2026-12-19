import type { Metadata } from 'next'
import { cookies } from 'next/headers'
import { redirect } from 'next/navigation'
import { getRoleFromCookies } from '@/server/auth'
import AdminLoginPage from '@/features/admin/components/AdminLoginPage'

export const metadata: Metadata = {
  title: '私人控制台登录',
  robots: { index: false, follow: false },
}

export default async function AdminLoginRoute() {
  const cookieStore = await cookies()
  const role = await getRoleFromCookies(cookieStore)

  if (role === 'owner') {
    redirect('/admin')
  }

  return <AdminLoginPage />
}
