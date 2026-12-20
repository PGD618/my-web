'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { FiLogOut } from 'react-icons/fi'
import { useOwnerSession } from '@/shared/auth/OwnerSessionProvider'
import { Tooltip } from '@/shared/ui/Tooltip'

/**
 * 清掉 admin_session cookie 并跳回登录页。7 天免登录靠的是浏览器带着这个 cookie，
 * 不是设备绑定——同一浏览器换个人用也会被当成 owner，所以需要一个主动退出的入口。
 *
 * 仅在服务端确认清理成功后才跳转 `/admin/login`，避免退出失败时触发 `/admin/login -> /admin` 重定向死循环。
 */
export function LogoutButton() {
  const router = useRouter()
  const { setIsOwner } = useOwnerSession()
  const [loading, setLoading] = useState(false)
  const [show, setShow] = useState(false)
  const [failed, setFailed] = useState(false)

  async function handleLogout() {
    if (loading) return
    setLoading(true)
    setFailed(false)
    try {
      const res = await fetch('/api/admin/logout', { method: 'POST' })
      if (!res.ok) {
        setFailed(true)
        setShow(true)
        setLoading(false)
        return
      }
      setIsOwner(false)
      router.push('/admin/login')
      router.refresh()
    } catch {
      setFailed(true)
      setShow(true)
      setLoading(false)
    }
  }

  return (
    <div className="relative flex items-center justify-center">
      <button
        type="button"
        onClick={handleLogout}
        disabled={loading}
        aria-label={failed ? '退出失败，点击重试' : '退出登录'}
        onMouseEnter={() => setShow(true)}
        onMouseLeave={() => {
          if (!failed) setShow(false)
        }}
        onFocus={() => setShow(true)}
        onBlur={() => {
          if (!failed) setShow(false)
        }}
        className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl border transition-colors disabled:opacity-50 ${
          failed
            ? 'border-red-500/45 bg-red-500/10 text-red-400 hover:border-red-400/60'
            : 'border-white/10 bg-white/5 text-zinc-400 hover:border-red-500/30 hover:text-red-400'
        }`}
      >
        <FiLogOut className="h-4 w-4" />
      </button>
      <Tooltip visible={(show || failed) && !loading} placement="bottom">
        {failed ? '退出失败，点击重试' : '退出登录'}
      </Tooltip>
    </div>
  )
}
