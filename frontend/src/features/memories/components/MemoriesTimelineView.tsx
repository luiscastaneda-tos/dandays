'use client'

import NextLink from 'next/link'
import { useRouter } from 'next/navigation'
import { useState } from 'react'
import { Button } from '@/components/atoms/Button'
import { Chip } from '@/components/atoms/Chip'
import { HeartIcon, MessageSquareIcon, PhotoIcon } from '@/components/atoms/icons'
import { ButtonLink } from '@/components/atoms/Link'
import { Select } from '@/components/atoms/Select'
import { AvatarStack } from '@/components/molecules/AvatarStack'
import { formatAddedDate, formatCalendarDateShort, formatMonthYear } from '@/lib/format-date'
import { routes } from '@/lib/routes'
import { CoverArt } from '@/features/memories/components/CoverArt'
import { MemoriesHeaderBar } from '@/features/memories/components/MemoriesHeaderBar'
import { MemoriesErrorState } from '@/features/memories/components/MemoriesStates'
import { PrivacyBadge } from '@/features/memories/components/PrivacyBadge'
import { memoriesCopy } from '@/features/memories/copy'
import { listTimelinePageAction } from '@/features/memories/social-actions'
import type {
  FolderSummary,
  MemoriesListData,
  MemorySummary,
  MemoryYearItem,
} from '@/features/memories/types'
import { useToast } from '@/providers/ToastProvider'

type MemoriesTimelineViewProps = {
  initialStatus: 'ok' | 'error'
  folders: FolderSummary[]
  years: MemoryYearItem[]
  initialMemories: MemoriesListData
  selectedYear?: number
  selectedFolderId?: string
}

type TimelinePageState = {
  items: MemorySummary[]
  nextCursor: string | null
  loadingMore: boolean
}

function buildTimelineHref(year?: number, folderId?: string): string {
  const params = new URLSearchParams()
  params.set('vista', 'tiempo')
  if (year !== undefined) {
    params.set('anio', String(year))
  }
  if (folderId !== undefined) {
    params.set('rama', folderId)
  }
  return `${routes.memories}?${params.toString()}`
}

function groupByMonth(items: readonly MemorySummary[]): {
  key: string
  label: string
  items: MemorySummary[]
}[] {
  const groups: { key: string; label: string; items: MemorySummary[] }[] = []
  const byKey = new Map<string, { key: string; label: string; items: MemorySummary[] }>()
  for (const memory of items) {
    const bucket = formatMonthYear(memory.happenedAt, memory.createdAt)
    let group = byKey.get(bucket.key)
    if (group === undefined) {
      group = { key: bucket.key, label: bucket.label, items: [] }
      byKey.set(bucket.key, group)
      groups.push(group)
    }
    group.items.push(memory)
  }
  return groups
}

export function MemoriesTimelineView({
  initialStatus,
  folders,
  years,
  initialMemories,
  selectedYear,
  selectedFolderId,
}: MemoriesTimelineViewProps) {
  const router = useRouter()
  const toast = useToast()
  const { timeline } = memoriesCopy
  const [page, setPage] = useState<TimelinePageState>({
    items: initialMemories.items,
    nextCursor: initialMemories.nextCursor,
    loadingMore: false,
  })

  const visibleFolders = folders.slice(0, 3)
  const extraFolders = folders.slice(3)
  const extraSelectedValue = extraFolders.some((folder) => folder.id === selectedFolderId)
    ? (selectedFolderId ?? '')
    : ''

  async function handleLoadMore() {
    if (page.nextCursor === null || page.loadingMore) {
      return
    }
    setPage((prev) => ({ ...prev, loadingMore: true }))
    const res = await listTimelinePageAction({
      ...(selectedYear !== undefined ? { year: selectedYear } : {}),
      ...(selectedFolderId !== undefined ? { folderId: selectedFolderId } : {}),
      cursor: page.nextCursor,
    })
    if (!res.ok) {
      toast.error(res.error.message)
      setPage((prev) => ({ ...prev, loadingMore: false }))
      return
    }
    setPage((prev) => ({
      items: [...prev.items, ...res.data.items],
      nextCursor: res.data.nextCursor,
      loadingMore: false,
    }))
  }

  const monthGroups = groupByMonth(page.items)

  return (
    <div className="flex flex-1 flex-col gap-5 pb-16 md:pb-4">
      <MemoriesHeaderBar activeTab="mine" activeView="timeline" />

      {initialStatus === 'error' ? (
        <MemoriesErrorState onRetry={() => router.refresh()} />
      ) : (
        <>
          <div className="flex flex-col gap-2.5">
            {folders.length > 0 ? (
              <div className="flex flex-wrap items-center gap-2">
                <Chip
                  selected={selectedFolderId === undefined}
                  onClick={() => router.push(buildTimelineHref(selectedYear, undefined))}
                >
                  {timeline.allFolders}
                </Chip>
                {visibleFolders.map((folder) => (
                  <Chip
                    key={folder.id}
                    selected={selectedFolderId === folder.id}
                    onClick={() => router.push(buildTimelineHref(selectedYear, folder.id))}
                  >
                    {folder.name}
                  </Chip>
                ))}
                {extraFolders.length > 0 ? (
                  <div className="w-44">
                    <Select
                      size="sm"
                      aria-label={timeline.moreFolders}
                      value={extraSelectedValue}
                      onChange={(event) => {
                        const value = event.target.value
                        router.push(
                          buildTimelineHref(selectedYear, value === '' ? undefined : value),
                        )
                      }}
                    >
                      <option value="">{timeline.moreFolders}</option>
                      {extraFolders.map((folder) => (
                        <option key={folder.id} value={folder.id}>
                          {folder.name}
                        </option>
                      ))}
                    </Select>
                  </div>
                ) : null}
              </div>
            ) : null}

            {years.length > 0 ? (
              <div className="flex flex-wrap items-center gap-2">
                <Chip
                  selected={selectedYear === undefined}
                  onClick={() => router.push(buildTimelineHref(undefined, selectedFolderId))}
                >
                  {timeline.allYears}
                </Chip>
                {years.map((item) => (
                  <Chip
                    key={item.year}
                    selected={selectedYear === item.year}
                    onClick={() => router.push(buildTimelineHref(item.year, selectedFolderId))}
                  >
                    {item.year} · {item.count}
                  </Chip>
                ))}
              </div>
            ) : null}
          </div>

          {monthGroups.length === 0 ? (
            <div className="flex flex-col items-center justify-center gap-3.5 rounded-card border border-dashed border-line bg-surface px-6 py-16 text-center">
              <div className="flex max-w-sm flex-col gap-1">
                <h2 className="m-0 text-base font-semibold text-ink">{timeline.emptyTitle}</h2>
                <p className="m-0 text-sm text-muted">{timeline.emptyDescription}</p>
              </div>
              <ButtonLink href={buildTimelineHref()} variant="secondary" size="sm">
                {timeline.clearFilters}
              </ButtonLink>
            </div>
          ) : (
            <div className="flex flex-col gap-7">
              {monthGroups.map((group) => (
                <section key={group.key} className="flex flex-col gap-3">
                  <h2 className="m-0 font-serif text-xl font-medium text-ink">{group.label}</h2>
                  <div className="flex flex-col gap-3 border-l-2 border-line-soft pl-4 md:pl-6">
                    {group.items.map((memory) => {
                      const dateLabel =
                        formatCalendarDateShort(memory.happenedAt) ??
                        formatAddedDate(memory.createdAt)
                      const stackItems =
                        memory.access?.preview.map((person, index) => ({
                          id: `${person.displayName}-${String(index)}`,
                          label: person.displayName,
                          avatarUrl: person.avatarUrl,
                        })) ?? []
                      const viewerNames =
                        memory.access?.preview.map((person) => person.displayName) ?? []
                      return (
                        <article
                          key={memory.id}
                          className="overflow-hidden rounded-memo border border-line-soft bg-surface transition-[border-color,box-shadow] hover:border-line hover:shadow-sm"
                        >
                          <NextLink
                            href={routes.memoryDetail(memory.id)}
                            className="flex flex-col gap-3 p-3.5 sm:flex-row sm:items-stretch focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
                          >
                            <CoverArt
                              src={memory.cover?.url ?? null}
                              alt={memory.title}
                              seed={memory.id}
                              className="aspect-[16/10] w-full flex-none rounded-2xl sm:aspect-auto sm:h-auto sm:min-h-[120px] sm:w-44"
                            />
                            <div className="flex min-w-0 flex-1 flex-col gap-1.5">
                              <div className="flex flex-wrap items-center gap-2">
                                <span className="text-[11px] font-semibold tracking-[0.04em] text-muted uppercase">
                                  {dateLabel}
                                </span>
                                {memory.happenedAtIsEstimated ? (
                                  <span className="rounded-full bg-canvas px-2 py-0.5 text-[11px] font-medium text-muted">
                                    {timeline.estimatedDate}
                                  </span>
                                ) : null}
                                {memory.folder.path !== null ? (
                                  <span className="truncate text-xs text-muted">
                                    · {memory.folder.path}
                                  </span>
                                ) : null}
                              </div>

                              <h3 className="m-0 font-serif text-xl leading-snug font-medium text-ink">
                                {memory.title}
                              </h3>

                              {memory.excerpt !== null ? (
                                <p className="m-0 line-clamp-2 text-[13px] leading-relaxed text-ink-soft">
                                  {memory.excerpt}
                                </p>
                              ) : null}

                              <div className="mt-auto flex flex-wrap items-center justify-between gap-2 pt-2">
                                <div className="flex flex-wrap items-center gap-3 text-xs text-muted">
                                  <span className="inline-flex items-center gap-1">
                                    <PhotoIcon size={14} />
                                    {memory.counts.photos +
                                      memory.counts.videos +
                                      memory.counts.audios}
                                  </span>
                                  <span className="inline-flex items-center gap-1">
                                    <MessageSquareIcon size={14} />
                                    {memory.counts.comments}
                                  </span>
                                  <span className="inline-flex items-center gap-1">
                                    <HeartIcon size={14} />
                                    {memory.counts.likes}
                                  </span>
                                  {memory.access !== null ? (
                                    <PrivacyBadge
                                      access={memory.access}
                                      entity="memory"
                                      showAvatars={false}
                                    />
                                  ) : null}
                                </div>

                                {memory.access !== null && memory.access.peopleCount > 0 ? (
                                  <AvatarStack
                                    items={stackItems}
                                    totalCount={memory.access.peopleCount}
                                    ariaLabel={memoriesCopy.privacy.viewersLabel(
                                      viewerNames,
                                      memory.access.peopleCount,
                                    )}
                                  />
                                ) : null}
                              </div>
                            </div>
                          </NextLink>
                        </article>
                      )
                    })}
                  </div>
                </section>
              ))}

              {page.nextCursor !== null ? (
                <div className="flex justify-center pt-2">
                  <Button
                    variant="secondary"
                    size="sm"
                    loading={page.loadingMore}
                    onClick={() => void handleLoadMore()}
                  >
                    {timeline.loadMore}
                  </Button>
                </div>
              ) : null}
            </div>
          )}
        </>
      )}
    </div>
  )
}
