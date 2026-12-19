'use client'

import Link from 'next/link'
import { FiHome, FiRefreshCw } from 'react-icons/fi'
import {
  StatusPage,
  STATUS_PRIMARY_BUTTON,
  STATUS_SECONDARY_BUTTON,
} from '@/shared/ui/StatusPage'

export default function Error({
  error,
  reset,
}: {
  error: Error & { digest?: string }
  reset: () => void
}) {
  return (
    <StatusPage
      badge="500 · Runtime Error"
      badgeTone="danger"
      code="500"
      heading="页面运行遇阻"
      description="渲染当前视图时发生了意外中断，可以尝试重新加载，或先返回首页。"
      digest={error.digest}
      actions={
        <div className="flex flex-wrap items-center justify-center gap-2.5">
          <button type="button" onClick={reset} className={STATUS_PRIMARY_BUTTON}>
            <FiRefreshCw className="h-3.5 w-3.5" />
            重新加载
          </button>
          <Link href="/" className={STATUS_SECONDARY_BUTTON}>
            <FiHome className="h-3.5 w-3.5" />
            返回首页
          </Link>
        </div>
      }
      footer={
        <span className="font-mono text-[10px] uppercase tracking-[0.26em] text-zinc-600">
          PGD Studio · Recovery Mode
        </span>
      }
    />
  )
}
