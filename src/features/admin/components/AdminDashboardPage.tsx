import { cookies } from 'next/headers'
import { redirect } from 'next/navigation'
import { getRoleFromCookies } from '@/server/auth'
import { getPrivateAppViews } from '@/server/privateApps'
import { AdminDashboardClient } from './AdminDashboardClient'

function sanitizeHttpUrl(raw: string | undefined): string | null {
  const trimmed = raw?.trim()
  if (!trimmed) return null
  try {
    const parsed = new URL(trimmed)
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return null
    }
    if (parsed.username || parsed.password) {
      return null
    }
    return `${parsed.origin}${parsed.pathname}`.replace(/\/$/, '')
  } catch {
    return null
  }
}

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
  const mailAppUrl = sanitizeHttpUrl(process.env.PRIVATE_MAIL_URL)
  const mailConfigured = Boolean(
    mailAppUrl && process.env.PRIVATE_MAIL_SUMMARY_TOKEN?.trim()
  )

  return (
    <AdminDashboardClient
      privateApps={privateApps}
      memosConfigured={memosConfigured}
      beecountConfigured={beecountConfigured}
      mailConfigured={mailConfigured}
      mailAppUrl={mailAppUrl}
    />
  )
}
