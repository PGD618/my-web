import type { Metadata } from 'next'
import { NotesPage } from '@/features/notes/components/NotesPage'
import { getPublicMemos } from '@/server/publicMemos'

export const revalidate = 120

export const metadata: Metadata = {
  title: '随记',
  description: '公开的碎片笔记、工程随想与阶段记录。',
  openGraph: {
    title: '随记 · Public Notes',
    description: '日常开发里的短思考、器物迭代记录与公开片段。',
    url: '/notes',
  },
}

export default async function Page() {
  const feed = await getPublicMemos()
  return <NotesPage configured={feed.configured} items={feed.items} />
}
