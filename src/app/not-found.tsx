import type { Metadata } from 'next'
import Link from 'next/link'
import { FiHome, FiLayers, FiMessageCircle } from 'react-icons/fi'
import {
  StatusPage,
  STATUS_PRIMARY_BUTTON,
  STATUS_SECONDARY_BUTTON,
} from '@/shared/ui/StatusPage'

export const metadata: Metadata = {
  title: '404 · 未觅此页',
  robots: { index: false, follow: false },
}

export default function NotFound() {
  return (
    <StatusPage
      badge="404 · Not Found"
      badgeTone="neutral"
      code="404"
      heading="此页未曾落墨"
      description="你访问的路径不存在，或内容已调整迁移。可以从下方回到主站，或让青砚为你引路。"
      actions={
        <div className="flex flex-wrap items-center justify-center gap-2.5">
          <Link href="/" className={STATUS_PRIMARY_BUTTON}>
            <FiHome className="h-3.5 w-3.5" />
            返回首页
          </Link>
          <Link href="/projects" className={STATUS_SECONDARY_BUTTON}>
            <FiLayers className="h-3.5 w-3.5" />
            作品与模块
          </Link>
          <Link href="/chat" className={STATUS_SECONDARY_BUTTON}>
            <FiMessageCircle className="h-3.5 w-3.5" />
            问问青砚
          </Link>
        </div>
      }
      footer={
        <span className="font-mono text-[10px] uppercase tracking-[0.26em] text-zinc-600">
          PGD Studio · Route Unmapped
        </span>
      }
    />
  )
}
