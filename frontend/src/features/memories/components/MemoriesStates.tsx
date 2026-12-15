'use client'

import { useRouter } from 'next/navigation'
import { Button } from '@/components/atoms/Button'
import { AlertIcon, FolderIcon, PlusIcon } from '@/components/atoms/icons'
import { ButtonLink } from '@/components/atoms/Link'
import { routes } from '@/lib/routes'
import { memoriesCopy } from '@/features/memories/copy'

export function MemoriesLoadingSkeleton() {
  return (
    <div className="flex flex-1 flex-col gap-6" aria-busy="true">
      <div className="flex flex-col gap-3">
        <div className="h-9 w-48 animate-pulse rounded-xl bg-line-soft" />
        <div className="flex gap-2">
          <div className="h-9 w-32 animate-pulse rounded-full bg-line-soft" />
          <div className="h-9 w-40 animate-pulse rounded-full bg-line-soft" />
        </div>
      </div>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {Array.from({ length: 4 }, (_, index) => (
          <div
            key={index}
            className="overflow-hidden rounded-memo border border-line-soft bg-surface"
          >
            <div className="aspect-[16/10] animate-pulse bg-line-soft" />
            <div className="flex flex-col gap-2 p-4">
              <div className="h-4 w-2/3 animate-pulse rounded bg-line-soft" />
              <div className="h-3 w-1/2 animate-pulse rounded bg-line-soft" />
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}

export function MemoriesErrorState({ onRetry }: { onRetry?: () => void }) {
  const router = useRouter()
  const { loadError } = memoriesCopy.root
  return (
    <div className="flex flex-col items-center justify-center gap-4 rounded-card border border-line-soft bg-surface px-6 py-12 text-center">
      <div className="flex size-12 items-center justify-center rounded-full bg-danger-soft text-danger">
        <AlertIcon size={22} />
      </div>
      <div className="flex max-w-sm flex-col gap-1">
        <h2 className="m-0 font-serif text-2xl font-medium text-ink">{loadError.title}</h2>
        <p className="m-0 text-sm text-muted">{loadError.description}</p>
      </div>
      <Button variant="secondary" size="sm" onClick={onRetry ?? (() => router.refresh())}>
        {loadError.retry}
      </Button>
    </div>
  )
}

export function MemoriesFirstTimeState({ onCreateFolder }: { onCreateFolder: () => void }) {
  const { firstTime } = memoriesCopy.root
  return (
    <div className="flex flex-col items-center justify-center gap-5 rounded-card border border-line-soft bg-surface px-6 py-14 text-center">
      <div className="flex size-14 items-center justify-center rounded-2xl bg-primary-soft text-primary">
        <FolderIcon size={26} />
      </div>
      <div className="flex max-w-md flex-col gap-1.5">
        <h2 className="m-0 font-serif text-[26px] font-medium text-ink">{firstTime.title}</h2>
        <p className="m-0 text-[15px] leading-relaxed text-muted">{firstTime.description}</p>
      </div>
      <Button size="sm" onClick={onCreateFolder}>
        <PlusIcon size={16} />
        {firstTime.cta}
      </Button>
    </div>
  )
}

export function FolderEmptyState({
  folderName,
  canCreateMemory,
  canCreateSubfolder,
  onCreateMemory,
  onCreateSubfolder,
}: {
  folderName: string
  canCreateMemory: boolean
  canCreateSubfolder: boolean
  onCreateMemory: () => void
  onCreateSubfolder: () => void
}) {
  const { folderDetail, root } = memoriesCopy
  return (
    <div className="flex flex-col items-center justify-center gap-4 rounded-card border border-line-soft bg-surface px-6 py-12 text-center">
      <div className="flex size-12 items-center justify-center rounded-2xl bg-primary-soft text-primary">
        <FolderIcon size={22} />
      </div>
      <div className="flex max-w-md flex-col gap-1">
        <h2 className="m-0 font-serif text-2xl font-medium text-ink">
          {folderDetail.emptyTitle(folderName)}
        </h2>
        <p className="m-0 text-sm text-muted">{folderDetail.emptyDescription}</p>
      </div>
      <div className="flex flex-wrap justify-center gap-2.5">
        {canCreateSubfolder ? (
          <Button variant="secondary" size="sm" onClick={onCreateSubfolder}>
            {root.newSubfolder}
          </Button>
        ) : null}
        {canCreateMemory ? (
          <Button size="sm" onClick={onCreateMemory}>
            <PlusIcon size={16} />
            {root.newMemory}
          </Button>
        ) : null}
      </div>
    </div>
  )
}

export function MemoriesNotFoundState({
  title,
  description,
}: {
  title: string
  description: string
}) {
  return (
    <div className="flex flex-col items-center justify-center gap-5 rounded-card border border-line-soft bg-surface px-6 py-14 text-center">
      <div className="flex size-12 items-center justify-center rounded-full bg-canvas text-muted">
        <AlertIcon size={22} />
      </div>
      <div className="flex max-w-md flex-col gap-1.5">
        <h1 className="m-0 font-serif text-[28px] font-medium text-ink">{title}</h1>
        <p className="m-0 text-sm text-muted">{description}</p>
      </div>
      <ButtonLink href={routes.memories} variant="secondary" size="sm">
        {memoriesCopy.folderDetail.backToMemories}
      </ButtonLink>
    </div>
  )
}
