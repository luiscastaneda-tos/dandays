import type { ReactNode } from 'react'

type CardWithAsideScreenProps = {
  mobileBrand?: ReactNode
  aside: ReactNode
  asideLabelledBy: string
  children: ReactNode
}

export function CardWithAsideScreen({
  mobileBrand,
  aside,
  asideLabelledBy,
  children,
}: CardWithAsideScreenProps) {
  return (
    <main className="flex min-h-dvh flex-col bg-surface text-ink md:items-center md:justify-center md:bg-canvas md:px-6 md:py-12">
      {mobileBrand === undefined ? null : (
        <div className="px-5 pt-6 md:mb-6 md:px-0 md:pt-0 lg:hidden">{mobileBrand}</div>
      )}
      <div className="flex w-full flex-1 flex-col md:max-w-[520px] md:flex-none lg:max-w-[980px] lg:flex-row lg:items-stretch lg:gap-6">
        <div className="flex flex-1 flex-col px-5 pt-6 pb-6 md:rounded-card md:border md:border-line-soft md:bg-surface md:p-9 lg:min-w-0 lg:basis-[440px]">
          {children}
        </div>
        <aside
          aria-labelledby={asideLabelledBy}
          className="hidden rounded-card bg-primary p-9 text-on-primary lg:flex lg:min-w-0 lg:flex-1 lg:basis-[380px] lg:flex-col lg:gap-[18px]"
        >
          {aside}
        </aside>
      </div>
    </main>
  )
}
