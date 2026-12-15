'use client'

import {
  createContext,
  use,
  useCallback,
  useEffect,
  useMemo,
  useReducer,
  useRef,
  type ReactNode,
} from 'react'
import type { ToastVariant } from '@/components/molecules/Toast'
import { ToastViewport } from '@/components/organisms/ToastViewport'
import { toastReducer } from '@/providers/toast.reducer'

const AUTO_DISMISS_MS = 6000

type ToastApi = {
  show: (variant: ToastVariant, message: string) => void
  success: (message: string) => void
  error: (message: string) => void
  info: (message: string) => void
  dismiss: (id: string) => void
}

const ToastContext = createContext<ToastApi | null>(null)

type ToastProviderProps = {
  dismissLabel: string
  regionLabel: string
  children: ReactNode
}

export function ToastProvider({ dismissLabel, regionLabel, children }: ToastProviderProps) {
  const [toasts, dispatch] = useReducer(toastReducer, [])
  const timersRef = useRef(new Map<string, number>())
  const nextIdRef = useRef(0)

  useEffect(() => {
    const timers = timersRef.current
    return () => {
      for (const timer of timers.values()) {
        window.clearTimeout(timer)
      }
      timers.clear()
    }
  }, [])

  const dismiss = useCallback((id: string) => {
    const timer = timersRef.current.get(id)
    if (timer !== undefined) {
      window.clearTimeout(timer)
      timersRef.current.delete(id)
    }
    dispatch({ type: 'dismiss', id })
  }, [])

  const show = useCallback((variant: ToastVariant, message: string) => {
    nextIdRef.current += 1
    const id = String(nextIdRef.current)
    dispatch({ type: 'show', toast: { id, variant, message } })
    const timer = window.setTimeout(() => {
      timersRef.current.delete(id)
      dispatch({ type: 'dismiss', id })
    }, AUTO_DISMISS_MS)
    timersRef.current.set(id, timer)
  }, [])

  const api = useMemo<ToastApi>(
    () => ({
      show,
      dismiss,
      success: (message) => show('success', message),
      error: (message) => show('error', message),
      info: (message) => show('info', message),
    }),
    [show, dismiss],
  )

  return (
    <ToastContext value={api}>
      {children}
      <ToastViewport
        toasts={toasts}
        onDismiss={dismiss}
        dismissLabel={dismissLabel}
        regionLabel={regionLabel}
      />
    </ToastContext>
  )
}

export function useToast(): ToastApi {
  const api = use(ToastContext)
  if (api === null) {
    throw new Error('useToast must be used within ToastProvider')
  }
  return api
}
