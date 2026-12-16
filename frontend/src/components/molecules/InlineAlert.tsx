import type { ReactNode } from 'react'
import { AlertIcon } from '@/components/atoms/icons'

type InlineAlertTone = 'danger' | 'brand'

const toneStyles: Record<InlineAlertTone, string> = {
  danger: 'bg-danger-soft text-danger',
  brand: 'bg-primary-soft text-primary',
}

export function InlineAlert({
  tone = 'danger',
  icon,
  children,
}: {
  tone?: InlineAlertTone
  icon?: ReactNode
  children: ReactNode
}) {
  return (
    <div
      role={tone === 'danger' ? 'alert' : 'status'}
      className={`flex items-start gap-2.5 rounded-field px-4 py-3 text-sm font-medium ${toneStyles[tone]}`}
    >
      {icon ?? <AlertIcon size={18} className="mt-px flex-none" />}
      <span>{children}</span>
    </div>
  )
}
