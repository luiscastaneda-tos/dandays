import type { ReactNode } from 'react'

type CardScreenProps = {
  brand?: ReactNode
  children: ReactNode
}

export function CardScreen({ brand, children }: CardScreenProps) {
  return (
    <main className="flex min-h-dvh flex-col bg-surface text-ink md:items-center md:justify-center md:bg-canvas md:px-6 md:py-12">
      {brand === undefined ? null : (
        <div className="px-5 pt-6 md:mb-6 md:px-0 md:pt-0">{brand}</div>
      )}
      <div className="flex w-full flex-1 flex-col px-5 pt-5 pb-6 md:max-w-[480px] md:flex-none md:rounded-card md:border md:border-line-soft md:bg-surface md:p-10">
        {children}
      </div>
    </main>
  )
}
