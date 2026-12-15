'use client'

import { useRouter } from 'next/navigation'
import { Button } from '@/components/atoms/Button'
import { AlertIcon, PlusIcon, SearchIcon, UsersIcon } from '@/components/atoms/icons'
import { ButtonLink } from '@/components/atoms/Link'
import { routes } from '@/lib/routes'
import { personsCopy } from '@/features/persons/copy'

export function PersonsLoadingSkeleton() {
  return (
    <div
      role="status"
      aria-label={personsCopy.states.loading}
      className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5"
    >
      {Array.from({ length: 10 }, (_, index) => (
        <div
          key={index}
          className="flex flex-col items-center gap-3 rounded-card border border-line-soft bg-surface p-5"
        >
          <div className="size-16 animate-pulse rounded-full bg-line-soft/70" />
          <div className="h-4 w-24 animate-pulse rounded-full bg-line-soft/70" />
          <div className="h-3 w-16 animate-pulse rounded-full bg-line-soft/50" />
          <div className="h-5 w-20 animate-pulse rounded-full bg-line-soft/50" />
        </div>
      ))}
    </div>
  )
}

export function PersonsEmptyState({ onAdd }: { onAdd: () => void }) {
  return (
    <div className="flex flex-col items-center justify-center gap-4 rounded-card border border-dashed border-line bg-surface px-6 py-14 text-center">
      <div className="flex size-14 items-center justify-center rounded-2xl bg-primary-soft text-primary">
        <UsersIcon size={26} />
      </div>
      <div className="flex max-w-sm flex-col gap-1.5">
        <h2 className="m-0 font-serif text-2xl font-medium text-ink">
          {personsCopy.states.emptyTitle}
        </h2>
        <p className="m-0 text-sm text-muted">{personsCopy.states.emptyText}</p>
      </div>
      <Button size="sm" onClick={onAdd}>
        <PlusIcon size={16} />
        {personsCopy.header.addPerson}
      </Button>
    </div>
  )
}

export function PersonsNoResultsState({
  query,
  tagName,
  onClear,
}: {
  query: string
  tagName: string | null
  onClear: () => void
}) {
  return (
    <div className="flex flex-col items-center justify-center gap-4 rounded-card border border-line-soft bg-surface px-6 py-14 text-center">
      <div className="flex size-14 items-center justify-center rounded-2xl bg-canvas text-muted">
        <SearchIcon size={24} />
      </div>
      <div className="flex max-w-sm flex-col gap-1.5">
        <h2 className="m-0 font-serif text-2xl font-medium text-ink">
          {personsCopy.states.noResultsTitle(query, tagName)}
        </h2>
        <p className="m-0 text-sm text-muted">{personsCopy.states.noResultsText}</p>
      </div>
      <Button variant="secondary" size="sm" onClick={onClear}>
        {personsCopy.filters.clearFilters}
      </Button>
    </div>
  )
}

export function PersonsErrorState({ onRetry }: { onRetry?: () => void }) {
  const router = useRouter()

  return (
    <div className="flex flex-col items-center justify-center gap-4 rounded-card border border-line-soft bg-surface px-6 py-14 text-center">
      <div className="flex size-14 items-center justify-center rounded-2xl bg-danger-soft text-danger">
        <AlertIcon size={26} />
      </div>
      <div className="flex max-w-sm flex-col gap-1.5">
        <h2 className="m-0 font-serif text-2xl font-medium text-ink">
          {personsCopy.states.errorTitle}
        </h2>
        <p className="m-0 text-sm text-muted">{personsCopy.states.errorText}</p>
      </div>
      <Button size="sm" onClick={onRetry ?? (() => router.refresh())}>
        {personsCopy.states.retry}
      </Button>
    </div>
  )
}

export function PersonNotFoundState() {
  return (
    <div className="flex flex-col items-center justify-center gap-4 rounded-card border border-line-soft bg-surface px-6 py-16 text-center">
      <div className="flex size-14 items-center justify-center rounded-2xl bg-primary-soft text-primary">
        <UsersIcon size={26} />
      </div>
      <div className="flex max-w-sm flex-col gap-1.5">
        <h1 className="m-0 font-serif text-2xl font-medium text-ink">
          {personsCopy.states.notFoundTitle}
        </h1>
        <p className="m-0 text-sm text-muted">{personsCopy.states.notFoundText}</p>
      </div>
      <ButtonLink href={routes.persons} variant="secondary" size="sm">
        {personsCopy.states.backToPersons}
      </ButtonLink>
    </div>
  )
}
