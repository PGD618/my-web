import { Suspense } from 'react'
import type { Metadata } from 'next'
import { ChatPage } from '@/features/ai-pet/components/ChatPage'

export const metadata: Metadata = {
  title: '青砚 · AI 助手',
  description: '与个人主站常驻 AI 助手「青砚」对话，探索项目实践、技术架构与成长经历。',
}

export default function Page() {
  return (
    <Suspense
      fallback={
        <div className="h-full bg-zinc-950" aria-busy="true" />
      }
    >
      <ChatPage />
    </Suspense>
  )
}
