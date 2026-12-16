'use client'

import NextLink from 'next/link'
import { Avatar } from '@/components/atoms/Avatar'
import { avatarToneFor } from '@/components/atoms/avatar-tone'
import { Button } from '@/components/atoms/Button'
import { Chip } from '@/components/atoms/Chip'
import {
  AlertIcon,
  ChevronRightIcon,
  CloseIcon,
  FolderIcon,
  LockIcon,
  SearchIcon,
} from '@/components/atoms/icons'
import { StatusIcon, StatusText } from '@/components/molecules/StatusPanel'
import { formatAddedDate, formatCalendarDateShort } from '@/lib/format-date'
import { initialsOf } from '@/lib/initials'
import { routes } from '@/lib/routes'
import { CoverArt } from '@/features/memories/components/CoverArt'
import { HighlightedText } from '@/features/memories/components/HighlightedText'
import { PrivacyBadge } from '@/features/memories/components/PrivacyBadge'
import { memoriesCopy } from '@/features/memories/copy'
import type {
  SearchFolderItem,
  SearchMatch,
  SearchMemoryItem,
  SearchResponseData,
  SearchScope,
} from '@/features/memories/types'

const SCOPE_OPTIONS: readonly SearchScope[] = ['all', 'mine', 'shared']

function formatFolderCounts(memoryCount: number, folderCount: number): string {
  const { counts } = memoriesCopy
  const parts = [counts.memories(memoryCount)]
  if (folderCount > 0) {
    parts.push(counts.folders(folderCount))
  }
  return parts.join(' · ')
}

function matchPrefix(field: SearchMatch['field']): string {
  return memoriesCopy.search.matchLabels[field]
}

function SearchLoadingSkeleton() {
  return (
    <div className="flex flex-col gap-6" aria-busy="true">
      <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3">
        {Array.from({ length: 2 }, (_, index) => (
          <div
            key={index}
            className="flex items-center gap-3 rounded-memo border border-line-soft bg-surface p-3"
          >
            <div className="size-12 shrink-0 animate-pulse rounded-xl bg-line-soft" />
            <div className="flex flex-1 flex-col gap-2">
              <div className="h-4 w-3/5 animate-pulse rounded-full bg-line-soft" />
              <div className="h-3 w-2/5 animate-pulse rounded-full bg-line-soft/70" />
            </div>
          </div>
        ))}
      </div>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {Array.from({ length: 3 }, (_, index) => (
          <div
            key={index}
            className="overflow-hidden rounded-memo border border-line-soft bg-surface"
          >
            <div className="aspect-[16/10] w-full animate-pulse bg-line-soft/70" />
            <div className="flex flex-col gap-2.5 p-4">
              <div className="h-3 w-20 animate-pulse rounded-full bg-line-soft/70" />
              <div className="h-5 w-3/4 animate-pulse rounded-full bg-line-soft" />
              <div className="h-3 w-full animate-pulse rounded-full bg-line-soft/60" />
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}

function SearchFolderRow({ folder, query }: { folder: SearchFolderItem; query: string }) {
  const { search, privacy } = memoriesCopy
  return (
    <NextLink
      href={routes.folderDetail(folder.id)}
      className="flex items-center gap-3 rounded-memo border border-line-soft bg-surface p-3 transition-[border-color,box-shadow] hover:border-line hover:shadow-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
    >
      <CoverArt
        src={folder.cover?.url ?? null}
        alt={folder.name}
        seed={folder.id}
        className="size-12 shrink-0 rounded-xl"
      />
      <div className="flex min-w-0 flex-1 flex-col gap-0.5">
        <div className="flex items-center justify-between gap-2">
          <p className="m-0 truncate text-sm font-semibold text-ink">
            <HighlightedText text={folder.name} query={query} />
          </p>
          {folder.isMine && folder.access !== null && !folder.access.inheritsAccess ? (
            <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-canvas px-2 py-0.5 text-[11px] font-medium text-muted">
              <LockIcon size={11} />
              {privacy.noInherit}
            </span>
          ) : null}
        </div>
        <p className="m-0 truncate text-xs text-muted">
          {folder.parent !== null ? `${search.inFolder(folder.parent.name)} · ` : ''}
          {formatFolderCounts(folder.memoryCount, folder.folderCount)}
        </p>
        {folder.isMine && folder.access !== null ? (
          <div className="pt-0.5">
            <PrivacyBadge access={folder.access} entity="folder" showAvatars={false} />
          </div>
        ) : folder.owner !== null ? (
          <div className="flex items-center gap-1.5 pt-0.5 text-xs text-muted">
            <Avatar
              src={folder.owner.avatarUrl}
              alt=""
              initials={initialsOf(folder.owner.displayName)}
              tone={avatarToneFor(folder.owner.userId)}
              size="xs"
              className="size-4 text-[9px]"
            />
            <span className="truncate">{search.sharedBy(folder.owner.displayName)}</span>
          </div>
        ) : null}
      </div>
      <ChevronRightIcon size={15} className="shrink-0 text-muted md:hidden" />
    </NextLink>
  )
}

function SearchMemoryCard({ item, query }: { item: SearchMemoryItem; query: string }) {
  const { search } = memoriesCopy
  const { card, isMine, owner, match } = item
  const dateLabel = formatCalendarDateShort(card.happenedAt) ?? formatAddedDate(card.createdAt)

  const footerBadge =
    isMine && card.access !== null ? (
      <PrivacyBadge
        access={card.access}
        entity="memory"
        inheritedFolderName={card.folder.path ?? undefined}
        showAvatars={false}
      />
    ) : owner !== null ? (
      <div className="flex items-center gap-1.5 text-xs text-muted">
        <Avatar
          src={owner.avatarUrl}
          alt=""
          initials={initialsOf(owner.displayName)}
          tone={avatarToneFor(owner.userId)}
          size="xs"
          className="size-4 text-[9px]"
        />
        <span className="truncate">{search.sharedBy(owner.displayName)}</span>
      </div>
    ) : null

  return (
    <article className="flex overflow-hidden rounded-memo border border-line-soft bg-surface transition-[border-color,box-shadow] hover:border-line hover:shadow-sm md:flex-col">
      <NextLink
        href={routes.memoryDetail(card.id)}
        aria-label={card.title}
        className="flex flex-1 gap-3 p-3 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary md:flex-col md:gap-0 md:p-0"
      >
        <CoverArt
          src={card.cover?.url ?? null}
          alt={card.title}
          seed={card.id}
          className="size-20 shrink-0 rounded-xl md:aspect-[16/10] md:size-auto md:w-full md:rounded-none"
        />

        <div className="flex min-w-0 flex-1 flex-col gap-1.5 md:p-4">
          <p className="m-0 text-[11px] font-semibold tracking-[0.04em] text-muted uppercase">
            {dateLabel}
          </p>

          <h3 className="m-0 line-clamp-2 font-serif text-[17px] leading-snug font-medium text-ink md:text-[19px]">
            <HighlightedText text={card.title} query={query} />
          </h3>

          {card.folder.path !== null ? (
            <p className="m-0 hidden items-center gap-1 truncate text-xs text-muted md:inline-flex">
              <FolderIcon size={12} className="shrink-0" />
              <span className="truncate">{card.folder.path}</span>
            </p>
          ) : null}

          {match !== null ? (
            <p className="m-0 line-clamp-2 text-xs leading-relaxed text-ink-soft md:text-[13px]">
              <span className="font-medium text-muted">{matchPrefix(match.field)}</span>{' '}
              <HighlightedText text={match.text} query={query} />
            </p>
          ) : card.excerpt !== null ? (
            <p className="m-0 hidden line-clamp-2 text-[13px] leading-relaxed text-ink-soft md:block">
              {card.excerpt}
            </p>
          ) : null}

          {footerBadge !== null ? <div className="mt-auto pt-1.5">{footerBadge}</div> : null}
        </div>
      </NextLink>
    </article>
  )
}

type MemoriesSearchResultsProps = {
  query: string
  scope: SearchScope
  status: 'loading' | 'ready' | 'error'
  refining: boolean
  loadingMore: boolean
  data: SearchResponseData | null
  onScopeChange: (scope: SearchScope) => void
  onClear: () => void
  onRetry: () => void
  onLoadMore: () => void
}

export function MemoriesSearchResults({
  query,
  scope,
  status,
  refining,
  loadingMore,
  data,
  onScopeChange,
  onClear,
  onRetry,
  onLoadMore,
}: MemoriesSearchResultsProps) {
  const { search } = memoriesCopy
  const folderItems = data?.folders.items ?? []
  const memoryItems = data?.memories.items ?? []
  const totalVisible = folderItems.length + memoryItems.length
  const activeQueryLabel = data?.query ?? query

  return (
    <div className="flex flex-1 flex-col gap-5">
      {refining ? (
        <div
          aria-hidden="true"
          className="h-0.5 w-full overflow-hidden rounded-full bg-primary-soft"
        >
          <div className="h-full w-1/3 animate-pulse rounded-full bg-primary" />
        </div>
      ) : null}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <span className="hidden text-sm font-medium text-ink-soft md:inline">
            {search.resultsFor(activeQueryLabel)}
          </span>
          <div
            role="radiogroup"
            aria-label={search.scopeLabel}
            className="inline-flex items-center gap-1 rounded-full border border-line-soft bg-surface p-1"
          >
            {SCOPE_OPTIONS.map((option) => (
              <Chip
                key={option}
                role="radio"
                aria-checked={scope === option}
                variant="subtle"
                size="sm"
                selected={scope === option}
                onClick={() => onScopeChange(option)}
              >
                {search.scopes[option]}
              </Chip>
            ))}
          </div>
        </div>

        <Button variant="secondary" size="sm" onClick={onClear} className="hidden md:inline-flex">
          <CloseIcon size={14} />
          {search.clear}
        </Button>
      </div>

      {status === 'loading' ? (
        <SearchLoadingSkeleton />
      ) : status === 'error' ? (
        <div className="flex flex-col items-center gap-4 rounded-card border border-line-soft bg-surface px-6 py-14 text-center">
          <span className="flex size-12 items-center justify-center rounded-full bg-danger-soft text-danger">
            <AlertIcon size={22} />
          </span>
          <div className="flex max-w-sm flex-col gap-1">
            <h2 className="m-0 font-serif text-2xl font-medium text-ink">{search.errorTitle}</h2>
            <p className="m-0 text-sm text-muted">{search.errorDescription}</p>
          </div>
          <Button variant="secondary" size="sm" onClick={onRetry}>
            {search.retry}
          </Button>
        </div>
      ) : totalVisible === 0 ? (
        <div className="flex flex-col items-center gap-4 rounded-card border border-line-soft bg-surface px-6 py-14 text-center">
          <StatusIcon tone="brand">
            <SearchIcon size={22} />
          </StatusIcon>
          {data?.otherScopeHasResults && scope !== 'all' ? (
            <>
              <div className="flex max-w-sm flex-col gap-1.5">
                <h2 className="m-0 font-serif text-2xl font-medium text-ink">
                  {scope === 'shared'
                    ? search.emptySharedTitle(activeQueryLabel)
                    : search.emptyMineTitle(activeQueryLabel)}
                </h2>
                <StatusText>
                  {scope === 'shared' ? search.emptySharedDescription : search.emptyMineDescription}
                </StatusText>
              </div>
              <Button size="sm" onClick={() => onScopeChange('all')}>
                {search.seeInAll}
              </Button>
            </>
          ) : (
            <>
              <div className="flex max-w-md flex-col gap-1.5">
                <h2 className="m-0 font-serif text-2xl font-medium text-ink">
                  {search.emptyTitle(activeQueryLabel)}
                </h2>
                <StatusText>{search.emptyDescription}</StatusText>
              </div>
              <Button variant="secondary" size="sm" onClick={onClear}>
                <CloseIcon size={14} />
                {search.clear}
              </Button>
            </>
          )}
        </div>
      ) : (
        <div
          className={`flex flex-col gap-6 transition-opacity ${refining ? 'opacity-50' : 'opacity-100'}`}
        >
          <p role="status" className="m-0 hidden text-xs font-medium text-muted md:block">
            {search.resultsCount(totalVisible)}
          </p>

          {folderItems.length > 0 ? (
            <section className="flex flex-col gap-3">
              <h2 className="m-0 text-sm font-semibold text-ink-soft">
                {search.foldersHeading(folderItems.length)}
              </h2>
              <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3">
                {folderItems.map((folder) => (
                  <SearchFolderRow key={folder.id} folder={folder} query={activeQueryLabel} />
                ))}
              </div>
              {data?.folders.hasMore ? (
                <p className="m-0 text-xs text-muted">{search.moreFoldersHint(activeQueryLabel)}</p>
              ) : null}
            </section>
          ) : null}

          {memoryItems.length > 0 ? (
            <section className="flex flex-col gap-3">
              <h2 className="m-0 text-sm font-semibold text-ink-soft">
                {search.memoriesHeading(memoryItems.length)}
              </h2>
              <div className="grid grid-cols-1 gap-3 md:grid-cols-2 md:gap-4 lg:grid-cols-4">
                {memoryItems.map((item) => (
                  <SearchMemoryCard key={item.card.id} item={item} query={activeQueryLabel} />
                ))}
              </div>

              {data?.memories.nextCursor !== null && data?.memories.nextCursor !== undefined ? (
                <div className="flex justify-center pt-2">
                  <Button variant="secondary" size="sm" loading={loadingMore} onClick={onLoadMore}>
                    {search.loadMore}
                  </Button>
                </div>
              ) : null}
            </section>
          ) : null}
        </div>
      )}
    </div>
  )
}
