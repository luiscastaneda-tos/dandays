'use client'

import NextLink from 'next/link'
import { Button } from '@/components/atoms/Button'
import { PlusIcon } from '@/components/atoms/icons'
import { InviteByEmailModal } from '@/features/persons/components/InviteByEmailModal'
import { LinkPersonModal } from '@/features/persons/components/LinkPersonModal'
import { ManageTagsModal } from '@/features/persons/components/ManageTagsModal'
import { PersonCard } from '@/features/persons/components/PersonCard'
import { PersonFormModal } from '@/features/persons/components/PersonFormModal'
import { PersonsFiltersBar } from '@/features/persons/components/PersonsFiltersBar'
import {
  PersonsEmptyState,
  PersonsErrorState,
  PersonsNoResultsState,
} from '@/features/persons/components/PersonsGridStates'
import { personsCopy } from '@/features/persons/copy'
import { usePersonsList } from '@/features/persons/hooks/usePersonsList'
import type { PersonsFilters, PersonsListData, TagItem } from '@/features/persons/types'
import { routes } from '@/lib/routes'

type PersonsViewProps = {
  initialStatus: 'ok' | 'error'
  initialPersons: PersonsListData | null
  initialTags: TagItem[]
  filters: PersonsFilters
}

export function PersonsView({
  initialStatus,
  initialPersons,
  initialTags,
  filters,
}: PersonsViewProps) {
  const { header, card } = personsCopy
  const {
    items,
    nextCursor,
    summary,
    searchValue,
    loadingMore,
    activeModal,
    applyFilter,
    handleSearchChange,
    loadMore,
    setActiveModal,
    clearPagedAndRefresh,
    handleTagsMutated,
    refresh,
  } = usePersonsList(initialPersons, filters)

  const activeTagName =
    filters.tagId === ''
      ? null
      : (initialTags.find((tag) => tag.id === filters.tagId)?.name ?? null)
  const hasActiveFilters =
    filters.q.trim() !== '' || filters.tagId !== '' || filters.account !== 'all'

  return (
    <div className="flex flex-1 flex-col gap-5">
      <div className="flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
        <div className="flex flex-col gap-1">
          <h1 className="m-0 font-serif text-[32px] leading-[1.08] font-medium tracking-[-0.02em] text-ink md:text-[38px]">
            {header.title}
          </h1>
          <p className="m-0 text-sm text-muted md:text-[15px]">{header.subtitle}</p>
        </div>

        <div className="hidden items-center gap-3 md:flex">
          <div className="inline-flex items-center rounded-full border border-line-soft bg-surface p-1">
            <span className="rounded-full bg-primary px-3.5 py-1.5 text-xs font-semibold text-on-primary">
              {header.gridView}
            </span>
            <NextLink
              href={routes.personsNetwork(filters.tagId || undefined)}
              className="rounded-full px-3.5 py-1.5 text-xs font-medium text-muted no-underline transition-colors hover:text-ink"
            >
              {header.networkView}
            </NextLink>
          </div>
          <Button size="sm" onClick={() => setActiveModal({ type: 'add' })}>
            <PlusIcon size={16} />
            {header.addPerson}
          </Button>
        </div>
      </div>

      <PersonsFiltersBar
        searchValue={searchValue}
        filters={filters}
        summary={summary}
        tags={initialTags}
        onSearchChange={handleSearchChange}
        onAccountChange={(account) => applyFilter({ account })}
        onTagChange={(tagId) => applyFilter({ tagId })}
        onManageTags={() => setActiveModal({ type: 'tags' })}
      />

      {initialStatus === 'error' ? (
        <PersonsErrorState onRetry={refresh} />
      ) : items.length === 0 ? (
        summary.total === 0 && !hasActiveFilters ? (
          <PersonsEmptyState onAdd={() => setActiveModal({ type: 'add' })} />
        ) : (
          <PersonsNoResultsState
            query={filters.q.trim()}
            tagName={activeTagName}
            onClear={() => applyFilter({ q: '', tagId: '', account: 'all' })}
          />
        )
      ) : (
        <>
          <div className="grid grid-cols-2 gap-3.5 sm:grid-cols-3 lg:grid-cols-5">
            {items.map((person) => (
              <PersonCard
                key={person.id}
                person={person}
                onLinkPerson={(target) => setActiveModal({ type: 'link', person: target })}
              />
            ))}
          </div>

          {nextCursor !== null ? (
            <div className="flex justify-center pt-2">
              <Button
                variant="secondary"
                size="sm"
                loading={loadingMore}
                onClick={() => void loadMore()}
              >
                {card.loadMore}
              </Button>
            </div>
          ) : null}
        </>
      )}

      <div className="fixed right-4 bottom-20 z-20 md:hidden">
        <Button size="sm" onClick={() => setActiveModal({ type: 'add' })} className="shadow-toast">
          <PlusIcon size={16} />
          {header.addShort}
        </Button>
      </div>

      {activeModal?.type === 'add' ? (
        <PersonFormModal
          key="create-person"
          open
          mode="create"
          tags={initialTags}
          onClose={() => setActiveModal(null)}
          onSaved={clearPagedAndRefresh}
          onTagCreated={refresh}
        />
      ) : null}

      {activeModal?.type === 'tags' ? (
        <ManageTagsModal
          key="manage-tags"
          open
          tags={initialTags}
          onClose={() => setActiveModal(null)}
          onMutated={handleTagsMutated}
        />
      ) : null}

      {activeModal?.type === 'link' ? (
        <LinkPersonModal
          key={`link-${activeModal.person.id}`}
          open
          personId={activeModal.person.id}
          personName={activeModal.person.displayName}
          onClose={() => setActiveModal(null)}
          onLinked={clearPagedAndRefresh}
          onInviteByEmail={() => setActiveModal({ type: 'invite', person: activeModal.person })}
        />
      ) : null}

      {activeModal?.type === 'invite' ? (
        <InviteByEmailModal
          key={`invite-${activeModal.person.id}`}
          open
          personId={activeModal.person.id}
          personName={activeModal.person.displayName}
          onClose={() => setActiveModal(null)}
        />
      ) : null}
    </div>
  )
}
