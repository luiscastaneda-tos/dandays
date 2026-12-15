'use client'

import {
  createContext,
  use,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react'

const POLL_INTERVAL_MS = 5 * 60 * 1000
const VISIBILITY_THROTTLE_MS = 30 * 1000

export type NotificationsContextValue = {
  readonly unreadCount: number
  readonly revision: number
  readonly refreshUnreadCount: () => Promise<void>
  readonly setUnreadCount: (count: number) => void
  readonly decrementUnread: (by?: number) => void
  readonly notifyChanged: () => void
}

const NotificationsContext = createContext<NotificationsContextValue | null>(null)

type NotificationsProviderProps = {
  fetchUnreadCount: () => Promise<number | null>
  children: ReactNode
}

export function NotificationsProvider({ fetchUnreadCount, children }: NotificationsProviderProps) {
  const [unreadCount, setUnreadCountState] = useState(0)
  const [revision, setRevision] = useState(0)
  const lastFetchedAtRef = useRef(0)

  const refreshUnreadCount = useCallback(async () => {
    lastFetchedAtRef.current = Date.now()
    try {
      const count = await fetchUnreadCount()
      if (count !== null) {
        setUnreadCountState(Math.max(0, count))
      }
    } catch {
      return
    }
  }, [fetchUnreadCount])

  useEffect(() => {
    let active = true
    lastFetchedAtRef.current = Date.now()
    void fetchUnreadCount()
      .then((count) => {
        if (active && count !== null) {
          setUnreadCountState(Math.max(0, count))
        }
      })
      .catch(() => undefined)

    const interval = window.setInterval(() => {
      void refreshUnreadCount()
    }, POLL_INTERVAL_MS)

    function handleVisibilityChange() {
      if (document.visibilityState !== 'visible') {
        return
      }
      if (Date.now() - lastFetchedAtRef.current >= VISIBILITY_THROTTLE_MS) {
        void refreshUnreadCount()
      }
    }

    document.addEventListener('visibilitychange', handleVisibilityChange)
    return () => {
      active = false
      window.clearInterval(interval)
      document.removeEventListener('visibilitychange', handleVisibilityChange)
    }
  }, [fetchUnreadCount, refreshUnreadCount])

  const setUnreadCount = useCallback((count: number) => {
    setUnreadCountState(Math.max(0, count))
  }, [])

  const decrementUnread = useCallback((by = 1) => {
    setUnreadCountState((current) => Math.max(0, current - by))
  }, [])

  const notifyChanged = useCallback(() => {
    setRevision((current) => current + 1)
    void refreshUnreadCount()
  }, [refreshUnreadCount])

  const value = useMemo<NotificationsContextValue>(
    () => ({
      unreadCount,
      revision,
      refreshUnreadCount,
      setUnreadCount,
      decrementUnread,
      notifyChanged,
    }),
    [unreadCount, revision, refreshUnreadCount, setUnreadCount, decrementUnread, notifyChanged],
  )

  return <NotificationsContext value={value}>{children}</NotificationsContext>
}

export function useNotifications(): NotificationsContextValue {
  const value = use(NotificationsContext)
  if (value === null) {
    throw new Error('useNotifications must be used inside NotificationsProvider.')
  }
  return value
}
