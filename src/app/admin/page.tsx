import type { Metadata } from 'next'

export const metadata: Metadata = {
  title: '私人控制台',
  robots: { index: false, follow: false },
}

export { default } from '@/features/admin/components/AdminDashboardPage'
