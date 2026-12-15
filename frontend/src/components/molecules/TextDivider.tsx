import type { ReactNode } from 'react'

export function TextDivider({ children }: { children: ReactNode }) {
  return (
    <div className="flex items-center gap-3 text-[13px] text-muted">
      <span aria-hidden="true" className="h-px flex-1 bg-divider" />
      {children}
      <span aria-hidden="true" className="h-px flex-1 bg-divider" />
    </div>
  )
}
