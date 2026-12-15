'use client'

import Image from 'next/image'
import NextLink from 'next/link'
import { useState } from 'react'
import { Avatar } from '@/components/atoms/Avatar'
import { avatarToneFor } from '@/components/atoms/avatar-tone'
import { Button } from '@/components/atoms/Button'
import { Chip } from '@/components/atoms/Chip'
import { PhotoIcon, PlusIcon } from '@/components/atoms/icons'
import { ButtonLink } from '@/components/atoms/Link'
import { formatAddedDate, formatCalendarDateShort } from '@/lib/format-date'
import { initialsOf } from '@/lib/initials'
import { routes } from '@/lib/routes'
import { listPersonMemoriesAction } from '@/features/persons/actions'
import { personsCopy } from '@/features/persons/copy'
import type {
  PersonMemoriesData,
  PersonMemoriesFilter,
  PersonMemoryItem,
} from '@/features/persons/types'
import { useToast } from '@/providers/ToastProvider'

type PersonMemoriesSectionProps = {
  personId: string
  displayName: string
  hasLinkedAccount: boolean
  initialMemories: PersonMemoriesData
}

type SectionState = {
  filter: PersonMemoriesFilter
  items: PersonMemoryItem[]
  counts: PersonMemoriesData['counts']
  nextCursor: string | null
  loading: boolean
}

const COVER_GRADIENTS = [
  'from-[#60c2a8] to-[#5d8fb8]',
  'from-[#e68773] to-[#cc6b9b]',
  'from-[#6c86db] to-[#8777d6]',
  'from-[#f0b44c] to-[#e0815c]',
  'from-[#b871cc] to-[#8d6bd6]',
] as const

function gradientForId(seed: string): string {
  let hash = 0
  for (let i = 0; i < seed.length; i += 1) {
    hash = (hash * 31 + seed.charCodeAt(i)) | 0
  }
  return COVER_GRADIENTS[Math.abs(hash) % COVER_GRADIENTS.length] ?? COVER_GRADIENTS[0]
}

export function PersonMemoriesSection({
  personId,
  displayName,
  hasLinkedAccount,
  initialMemories,
}: PersonMemoriesSectionProps) {
  const toast = useToast()
  const { profile } = personsCopy
  const [state, setState] = useState<SectionState>({
    filter: 'all',
    items: initialMemories.items,
    counts: initialMemories.counts,
    nextCursor: initialMemories.nextCursor,
    loading: false,
  })

  async function handleFilterChange(nextFilter: PersonMemoriesFilter) {
    if (nextFilter === state.filter || state.loading) {
      return
    }
    setState((prev) => ({ ...prev, filter: nextFilter, loading: true }))
    const res = await listPersonMemoriesAction(personId, { sharedBy: nextFilter })
    if (!res.ok) {
      toast.error(res.error.message)
      setState((prev) => ({ ...prev, loading: false }))
      return
    }
    setState({
      filter: nextFilter,
      items: res.data.items,
      counts: res.data.counts,
      nextCursor: res.data.nextCursor,
      loading: false,
    })
  }

  async function handleLoadMore() {
    if (state.nextCursor === null || state.loading) {
      return
    }
    setState((prev) => ({ ...prev, loading: true }))
    const res = await listPersonMemoriesAction(personId, {
      sharedBy: state.filter,
      cursor: state.nextCursor,
    })
    if (!res.ok) {
      toast.error(res.error.message)
      setState((prev) => ({ ...prev, loading: false }))
      return
    }
    setState((prev) => ({
      ...prev,
      items: [...prev.items, ...res.data.items],
      counts: res.data.counts,
      nextCursor: res.data.nextCursor,
      loading: false,
    }))
  }

  const totalCount = state.counts.all

  return (
    <section className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="m-0 font-serif text-2xl font-medium text-ink">
          {profile.memoriesTitle(displayName)}
          {totalCount > 0 ? (
            <span className="ml-2 font-sans text-sm font-normal text-muted">· {totalCount}</span>
          ) : null}
        </h2>

        {hasLinkedAccount && totalCount > 0 ? (
          <div className="flex flex-wrap items-center gap-1.5">
            <Chip
              selected={state.filter === 'all'}
              disabled={state.loading}
              onClick={() => void handleFilterChange('all')}
            >
              {profile.memoriesFilterAll(state.counts.all)}
            </Chip>
            <Chip
              selected={state.filter === 'me'}
              disabled={state.loading}
              onClick={() => void handleFilterChange('me')}
            >
              {profile.memoriesFilterMine(state.counts.me)}
            </Chip>
            <Chip
              selected={state.filter === 'them'}
              disabled={state.loading}
              onClick={() => void handleFilterChange('them')}
            >
              {profile.memoriesFilterTheirs(displayName, state.counts.them)}
            </Chip>
          </div>
        ) : null}
      </div>

      {totalCount === 0 ? (
        <div className="flex flex-col items-center justify-center gap-3.5 rounded-card border border-dashed border-line bg-surface px-6 py-14 text-center">
          <div className="flex size-12 items-center justify-center rounded-2xl bg-primary-soft text-primary">
            <PhotoIcon size={22} />
          </div>
          <div className="flex max-w-sm flex-col gap-1">
            <h3 className="m-0 text-base font-semibold text-ink">
              {profile.memoriesEmptyTitle(displayName)}
            </h3>
            <p className="m-0 text-sm text-muted">{profile.memoriesEmptyText}</p>
          </div>
          <ButtonLink href={routes.memories} size="sm">
            <PlusIcon size={16} />
            {profile.createMemory}
          </ButtonLink>
        </div>
      ) : state.items.length === 0 ? (
        <div className="rounded-card border border-dashed border-line bg-surface px-6 py-10 text-center text-sm text-muted">
          {profile.memoriesFilterEmpty}
        </div>
      ) : (
        <div className="flex flex-col gap-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {state.items.map((item) => {
              const dateLabel =
                formatCalendarDateShort(item.card.happenedAt) ??
                formatAddedDate(item.card.createdAt)
              const attribution =
                item.sharedBy === 'me'
                  ? profile.sharedByMe
                  : profile.sharedByThem(item.owner.displayName)
              return (
                <article
                  key={item.card.id}
                  className="flex flex-col overflow-hidden rounded-memo border border-line-soft bg-surface transition-[border-color,box-shadow] hover:border-line hover:shadow-sm"
                >
                  <NextLink
                    href={routes.memoryDetail(item.card.id)}
                    className="flex flex-1 flex-col focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
                  >
                    {item.card.cover !== null && item.card.cover.url !== null ? (
                      <div className="relative aspect-[16/10] w-full overflow-hidden">
                        <Image
                          src={item.card.cover.url}
                          alt={item.card.title}
                          fill
                          unoptimized
                          className="object-cover"
                        />
                      </div>
                    ) : (
                      <div
                        className={`aspect-[16/10] w-full bg-gradient-to-br ${gradientForId(item.card.id)}`}
                        aria-hidden="true"
                      />
                    )}

                    <div className="flex flex-1 flex-col gap-2 p-3.5">
                      <h3 className="m-0 line-clamp-2 font-serif text-lg leading-snug font-medium text-ink">
                        {item.card.title}
                      </h3>

                      <div className="mt-auto flex items-center gap-2 pt-1 text-xs text-muted">
                        <Avatar
                          src={item.owner.avatarUrl}
                          alt={item.owner.displayName}
                          initials={initialsOf(item.owner.displayName)}
                          size="xs"
                          tone={avatarToneFor(item.owner.userId)}
                        />
                        <span className="truncate">
                          {attribution} · {dateLabel}
                        </span>
                      </div>
                    </div>
                  </NextLink>
                </article>
              )
            })}
          </div>

          {state.nextCursor !== null ? (
            <div className="flex justify-center">
              <Button
                variant="secondary"
                size="sm"
                loading={state.loading}
                onClick={() => void handleLoadMore()}
              >
                {profile.loadMoreMemories}
              </Button>
            </div>
          ) : null}
        </div>
      )}
    </section>
  )
}
