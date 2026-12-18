import type { Metadata } from 'next'

export const metadata: Metadata = {
  title: 'Experience',
  description: '郭金波的实习履历、校园社区与技术成长时间线 — 万境千寻、语核科技与山西大学。',
  openGraph: {
    title: 'Experience · 履历时间线',
    description: '万境千寻、语核科技与山西大学技术成长轨迹。',
    url: '/experience',
  },
}

export { default } from "@/features/profile/components/ExperiencePage"
