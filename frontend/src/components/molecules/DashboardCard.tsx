import type { ReactNode } from 'react'

type DashboardCardProps = {
  id: string
  icon: ReactNode
  title: string
  action?: ReactNode
  children: ReactNode
  className?: string
}

export function DashboardCard({
  id,
  icon,
  title,
  action,
  children,
  className = '',
}: DashboardCardProps) {
  return (
    <section
      aria-labelledby={id}
      className={`flex flex-col gap-4 rounded-card border border-line-soft bg-surface p-5 sm:p-6 ${className}`.trim()}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2
          id={id}
          className="m-0 inline-flex items-center gap-2 text-xs font-semibold tracking-[0.06em] text-muted uppercase"
        >
          <span aria-hidden="true" className="inline-flex text-primary">
            {icon}
          </span>
          {title}
        </h2>
        {action ?? null}
      </div>
      {children}
    </section>
  )
}

export function DashboardCardSkeleton({ lines = 3 }: { lines?: number }) {
  return (
    <div
      aria-hidden="true"
      className="flex animate-pulse flex-col gap-4 rounded-card border border-line-soft bg-surface p-5 sm:p-6"
    >
      <span className="h-3 w-32 rounded-full bg-canvas" />
      {Array.from({ length: lines }, (_, index) => (
        <span key={index} className="h-10 rounded-2xl bg-canvas" />
      ))}
    </div>
  )
}
