import { FiAlertCircle } from 'react-icons/fi'

/**
 * 后台页面的克制错误提示条。message 为空时不渲染。
 */
export function ErrorBanner({ message, className = 'mb-4' }: { message?: string | null; className?: string }) {
  if (!message) return null
  return (
    <div
      role="alert"
      className={`${className} flex items-center gap-2 rounded-2xl border border-red-500/20 bg-red-500/[0.07] px-3.5 py-2.5 text-xs font-light tracking-wide text-red-300`}
    >
      <FiAlertCircle className="h-3.5 w-3.5 shrink-0 text-red-400" />
      <span>{message}</span>
    </div>
  )
}
