'use client'

import '@/shared/styles/globals.css'
import { FiHome, FiRefreshCw } from 'react-icons/fi'
import { PageGlow } from '@/shared/ui/PageGlow'
import {
  StatusContent,
  STATUS_PRIMARY_BUTTON,
  STATUS_SECONDARY_BUTTON,
} from '@/shared/ui/StatusPage'

// global-error 会替换根 layout，必须自带 html/body 与全局样式
export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string }
  reset: () => void
}) {
  return (
    <html lang="zh-CN" className="dark h-full">
      <body className="relative flex h-full w-full items-center justify-center overflow-hidden bg-zinc-950 px-6 py-10 font-sans text-zinc-200 antialiased">
        <PageGlow variant="danger" />
        <div
          aria-hidden="true"
          className="studio-grid pointer-events-none fixed inset-0 z-0 opacity-45 [mask-image:radial-gradient(ellipse_at_center,black_25%,transparent_75%)]"
        />
        <StatusContent
          badge="500 · Critical Error"
          badgeTone="danger"
          code="500"
          heading="应用暂时中断"
          description="应用根视图遇到未捕获的异常，请尝试重新加载或返回首页恢复。"
          digest={error.digest}
          actions={
            <div className="flex flex-wrap items-center justify-center gap-2.5">
              <button type="button" onClick={reset} className={STATUS_PRIMARY_BUTTON}>
                <FiRefreshCw className="h-3.5 w-3.5" />
                重新加载
              </button>
              {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
              <a href="/" className={STATUS_SECONDARY_BUTTON}>
                <FiHome className="h-3.5 w-3.5" />
                返回首页
              </a>
            </div>
          }
          footer={
            <span className="font-mono text-[10px] uppercase tracking-[0.26em] text-zinc-600">
              PGD Studio · Root Recovery
            </span>
          }
        />
      </body>
    </html>
  )
}
