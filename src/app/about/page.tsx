import type { Metadata } from 'next'

export const metadata: Metadata = {
  title: 'About',
  description: '郭金波（PGD618）— 山西大学软件工程大三在读，专注全栈工程、AI Agent 应用与具身智能系统。',
  openGraph: {
    title: 'About · 郭金波',
    description: '山西大学软件工程大三在读，专注全栈工程、AI Agent 应用与具身智能系统。',
    url: '/about',
  },
}

export { default } from "@/features/profile/components/AboutPage"
