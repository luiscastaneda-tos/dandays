import type { ReactNode } from 'react'
import { AlertIcon } from '@/components/atoms/icons'

export function InlineAlert({ children }: { children: ReactNode }) {
  return (
    <div
      role="alert"
      className="flex items-start gap-2.5 rounded-field bg-danger-soft px-4 py-3 text-sm font-medium text-danger"
    >
      <AlertIcon size={18} className="mt-px flex-none" />
      <span>{children}</span>
    </div>
  )
}
