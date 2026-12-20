import type { MetadataRoute } from 'next'
import { site } from '@/data/site'

const SITE_LAST_MODIFIED = {
  home: new Date('2026-12-20T00:00:00Z'),
  chat: new Date('2026-12-20T00:00:00Z'),
  projects: new Date('2026-12-20T00:00:00Z'),
  notes: new Date('2026-12-20T00:00:00Z'),
  experience: new Date('2026-12-19T00:00:00Z'),
  about: new Date('2026-12-19T00:00:00Z'),
} as const

export default function sitemap(): MetadataRoute.Sitemap {
  const baseUrl = site.url

  return [
    { url: baseUrl, lastModified: SITE_LAST_MODIFIED.home, changeFrequency: 'weekly', priority: 1 },
    { url: `${baseUrl}/chat`, lastModified: SITE_LAST_MODIFIED.chat, changeFrequency: 'weekly', priority: 0.95 },
    { url: `${baseUrl}/projects`, lastModified: SITE_LAST_MODIFIED.projects, changeFrequency: 'weekly', priority: 0.9 },
    { url: `${baseUrl}/notes`, lastModified: SITE_LAST_MODIFIED.notes, changeFrequency: 'daily', priority: 0.8 },
    { url: `${baseUrl}/experience`, lastModified: SITE_LAST_MODIFIED.experience, changeFrequency: 'monthly', priority: 0.7 },
    { url: `${baseUrl}/about`, lastModified: SITE_LAST_MODIFIED.about, changeFrequency: 'monthly', priority: 0.6 },
  ]
}
