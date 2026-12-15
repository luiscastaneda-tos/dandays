import type { ReactNode } from 'react'

export function SplitScreen({ children }: { children: ReactNode }) {
  return <div className="flex min-h-dvh flex-col bg-surface text-ink lg:flex-row">{children}</div>
}

export function SplitPanel({ label, children }: { label: string; children: ReactNode }) {
  return (
    <section
      aria-label={label}
      className="relative flex-none overflow-hidden bg-primary text-on-primary lg:flex lg:min-w-0 lg:flex-[1_1_480px] lg:flex-col lg:p-14"
    >
      {children}
    </section>
  )
}

export function SplitMain({ children }: { children: ReactNode }) {
  return (
    <main className="flex flex-1 flex-col px-5 py-6 lg:min-w-0 lg:flex-[1_1_440px] lg:items-center lg:justify-center lg:px-6 lg:py-14">
      <div className="flex w-full flex-1 flex-col lg:max-w-[420px] lg:flex-none">{children}</div>
    </main>
  )
}
