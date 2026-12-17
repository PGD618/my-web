import Link from 'next/link'
import { FiHome, FiLayers } from 'react-icons/fi'
import { StatusPage, STATUS_PRIMARY_BUTTON, STATUS_SECONDARY_BUTTON } from '@/shared/ui/StatusPage'

export default function NotFound() {
  return (
    <StatusPage
      badge="Error_404"
      badgeTone="neutral"
      heading="404"
      headingSize="text-[8rem]"
      description="这个页面不存在，或已被移除。"
      actions={
        <div className="flex items-center justify-center gap-4">
          <Link href="/" className={STATUS_PRIMARY_BUTTON}>
            <FiHome className="w-4 h-4" />
            返回首页
          </Link>
          <Link href="/projects" className={STATUS_SECONDARY_BUTTON}>
            <FiLayers className="w-4 h-4" />
            作品与模块
          </Link>
        </div>
      }
      footer={
        <div className="pt-4">
          <span className="text-[10px] font-mono text-zinc-800 uppercase tracking-[0.3em]">Page_not_found</span>
        </div>
      }
    />
  )
}
