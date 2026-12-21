import { PublicMemoryFooter } from '@/features/public-memory/components/PublicMemoryFooter'
import { PublicMemoryHeader } from '@/features/public-memory/components/PublicMemoryHeader'
import { publicMemoryCopy } from '@/features/public-memory/copy'

export function PublicMemoryLoadingSkeleton() {
  return (
    <div className="flex min-h-dvh flex-col bg-surface text-ink">
      <PublicMemoryHeader />
      <main
        aria-busy="true"
        aria-label={publicMemoryCopy.loading.ariaLabel}
        className="mx-auto flex w-full max-w-[1040px] flex-1 flex-col gap-6 px-5 py-8 sm:px-8 sm:py-10"
      >
        <div className="flex items-center gap-2.5">
          <div className="size-8 animate-pulse rounded-full bg-line-soft" />
          <div className="h-4 w-48 animate-pulse rounded-lg bg-line-soft" />
        </div>
        <div className="flex flex-col gap-3">
          <div className="h-10 w-3/4 max-w-[520px] animate-pulse rounded-xl bg-line-soft sm:h-14" />
          <div className="flex flex-wrap gap-3">
            <div className="h-6 w-28 animate-pulse rounded-full bg-line-soft" />
            <div className="h-6 w-36 animate-pulse rounded-full bg-line-soft" />
            <div className="h-6 w-24 animate-pulse rounded-full bg-line-soft" />
          </div>
        </div>
        <div className="flex flex-col gap-2">
          <div className="h-4 w-full max-w-[680px] animate-pulse rounded bg-line-soft" />
          <div className="h-4 w-2/3 max-w-[460px] animate-pulse rounded bg-line-soft" />
        </div>
        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4 sm:gap-3">
          <div className="col-span-2 aspect-[4/3] animate-pulse rounded-2xl bg-line-soft sm:row-span-2 sm:aspect-auto sm:min-h-[320px]" />
          <div className="aspect-square animate-pulse rounded-2xl bg-line-soft" />
          <div className="hidden aspect-square animate-pulse rounded-2xl bg-line-soft sm:block" />
          <div className="hidden aspect-square animate-pulse rounded-2xl bg-line-soft sm:block" />
        </div>
      </main>
      <PublicMemoryFooter />
    </div>
  )
}
