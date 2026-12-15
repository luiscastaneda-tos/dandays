import type { ReactNode } from 'react'

type StatusTone = 'brand' | 'success' | 'warning'

const toneStyles: Record<StatusTone, string> = {
  brand: 'bg-primary-soft text-primary',
  success: 'bg-success-soft text-success',
  warning: 'bg-warning-soft text-warning',
}

export function StatusPanel({ labelledBy, children }: { labelledBy: string; children: ReactNode }) {
  return (
    <section aria-labelledby={labelledBy} className="flex flex-1 flex-col gap-[18px]">
      {children}
    </section>
  )
}

export function StatusIcon({ tone, children }: { tone: StatusTone; children: ReactNode }) {
  return (
    <span
      aria-hidden="true"
      className={`flex size-14 flex-none items-center justify-center rounded-full ${toneStyles[tone]}`}
    >
      {children}
    </span>
  )
}

export function StatusText({ children }: { children: ReactNode }) {
  return <p className="m-0 text-[15px] text-ink-soft">{children}</p>
}

export function StatusNote({ children }: { children: ReactNode }) {
  return <p className="m-0 text-sm text-muted">{children}</p>
}

export function StatusActions({ children }: { children: ReactNode }) {
  return <div className="mt-auto flex flex-col gap-1.5 pt-2">{children}</div>
}
