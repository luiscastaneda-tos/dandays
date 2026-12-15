import type { ReactNode } from 'react'
import { appCopy } from '@/lib/app-copy'
import { AuthStateListener } from '@/providers/AuthStateListener'
import { ToastProvider } from '@/providers/ToastProvider'

export function AppProviders({ children }: { children: ReactNode }) {
  return (
    <ToastProvider dismissLabel={appCopy.toastDismiss} regionLabel={appCopy.toastRegion}>
      <AuthStateListener>{children}</AuthStateListener>
    </ToastProvider>
  )
}
