'use client'

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react'

const SESSION_SYNC_KEY = 'pgd:owner-session-sync'

interface OwnerSessionContextValue {
  isOwner: boolean
  checked: boolean
  setIsOwner: (value: boolean) => void
  refreshSession: () => Promise<boolean>
}

const OwnerSessionContext = createContext<OwnerSessionContextValue>({
  isOwner: false,
  checked: false,
  setIsOwner: () => {},
  refreshSession: async () => false,
})

function broadcastSessionChange(isOwner: boolean) {
  if (typeof window === 'undefined') return
  try {
    window.localStorage.setItem(SESSION_SYNC_KEY, `${isOwner ? '1' : '0'}:${Date.now()}`)
  } catch {
    // localStorage unavailable
  }
}

/**
 * 全站共享的站主会话状态提供器：
 * 仅在应用挂载时请求一次 `/api/admin/session`（取代 NavSidebar + ChatPage 每路由重复轮询），
 * 并在登录、退出、后台 401/403 过期或跨标签页切换时立即同步更新。
 */
export function OwnerSessionProvider({ children }: { children: ReactNode }) {
  const [isOwner, setIsOwnerState] = useState(false)
  const [checked, setChecked] = useState(false)

  const setIsOwner = useCallback((value: boolean) => {
    setIsOwnerState(value)
    setChecked(true)
    broadcastSessionChange(value)
  }, [])

  const refreshSession = useCallback(async (): Promise<boolean> => {
    try {
      const res = await fetch('/api/admin/session', { cache: 'no-store' })
      const data = res.ok ? ((await res.json()) as { authenticated?: unknown }) : null
      const authenticated = Boolean(data?.authenticated)
      setIsOwnerState(authenticated)
      setChecked(true)
      return authenticated
    } catch {
      setIsOwnerState(false)
      setChecked(true)
      return false
    }
  }, [])

  useEffect(() => {
    let cancelled = false
    fetch('/api/admin/session', { cache: 'no-store' })
      .then(res => (res.ok ? res.json() : null))
      .then((data: { authenticated?: unknown } | null) => {
        if (!cancelled) {
          setIsOwnerState(Boolean(data?.authenticated))
          setChecked(true)
        }
      })
      .catch(() => {
        if (!cancelled) {
          setIsOwnerState(false)
          setChecked(true)
        }
      })

    const onStorage = (e: StorageEvent) => {
      if (e.key === SESSION_SYNC_KEY && e.newValue) {
        setIsOwnerState(e.newValue.startsWith('1:'))
        setChecked(true)
      }
    }
    window.addEventListener('storage', onStorage)

    return () => {
      cancelled = true
      window.removeEventListener('storage', onStorage)
    }
  }, [])

  const value = useMemo<OwnerSessionContextValue>(
    () => ({ isOwner, checked, setIsOwner, refreshSession }),
    [isOwner, checked, setIsOwner, refreshSession]
  )

  return (
    <OwnerSessionContext.Provider value={value}>
      {children}
    </OwnerSessionContext.Provider>
  )
}

export function useOwnerSession(): OwnerSessionContextValue {
  return useContext(OwnerSessionContext)
}
