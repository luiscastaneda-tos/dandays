import type { ReactNode } from 'react'
import { CheckIcon, CircleIcon } from '@/components/atoms/icons'

export function Checklist({ id, children }: { id?: string; children: ReactNode }) {
  return (
    <ul id={id} className="flex flex-wrap gap-x-3.5 gap-y-1 pt-0.5 lg:gap-x-[18px] lg:gap-y-1.5">
      {children}
    </ul>
  )
}

type ChecklistItemProps = {
  status: 'met' | 'pending'
  statusLabel: string
  children: ReactNode
}

export function ChecklistItem({ status, statusLabel, children }: ChecklistItemProps) {
  return (
    <li
      className={`flex items-center gap-1.5 text-[13px] lg:gap-2 ${status === 'met' ? 'text-success' : 'text-muted'}`}
    >
      {status === 'met' ? <CheckIcon size={16} /> : <CircleIcon size={16} />}
      <span className="sr-only">{statusLabel}</span>
      {children}
    </li>
  )
}
