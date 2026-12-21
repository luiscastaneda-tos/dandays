import type { ReactNode } from 'react'

export default function PublicMemoryLayout({ children }: { children: ReactNode }) {
  return <div className="flex min-h-dvh flex-col bg-surface text-ink">{children}</div>
}
