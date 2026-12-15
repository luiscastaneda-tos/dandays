'use client'

import { useState } from 'react'
import { Avatar } from '@/components/atoms/Avatar'
import { avatarToneFor } from '@/components/atoms/avatar-tone'
import { Button } from '@/components/atoms/Button'
import { ArrowLeftIcon } from '@/components/atoms/icons'
import { ActionLink, ButtonLink } from '@/components/atoms/Link'
import { initialsOf } from '@/lib/initials'
import { routes } from '@/lib/routes'
import { SharedItemCard } from '@/features/memories/components/SharedItemCard'
import { memoriesCopy } from '@/features/memories/copy'
import { listSharedByOwnerPageAction } from '@/features/memories/social-actions'
import type { SharedByOwnerData, SharedItemEntry } from '@/features/memories/types'
import { useToast } from '@/providers/ToastProvider'

type SharedByOwnerViewProps = {
  data: SharedByOwnerData
}

type ItemsState = {
  items: SharedItemEntry[]
  nextCursor: string | null
  loadingMore: boolean
}

export function SharedByOwnerView({ data }: SharedByOwnerViewProps) {
  const toast = useToast()
  const { shared } = memoriesCopy
  const [state, setState] = useState<ItemsState>({
    items: data.items,
    nextCursor: data.nextCursor,
    loadingMore: false,
  })

  async function handleLoadMore() {
    if (state.nextCursor === null || state.loadingMore) {
      return
    }
    setState((prev) => ({ ...prev, loadingMore: true }))
    const res = await listSharedByOwnerPageAction(data.owner.userId, state.nextCursor)
    if (!res.ok) {
      toast.error(res.error.message)
      setState((prev) => ({ ...prev, loadingMore: false }))
      return
    }
    setState((prev) => ({
      items: [...prev.items, ...res.data.items],
      nextCursor: res.data.nextCursor,
      loadingMore: false,
    }))
  }

  return (
    <div className="flex flex-1 flex-col gap-6 pb-16 md:pb-4">
      <div className="flex items-center gap-2">
        <ActionLink href={routes.sharedMemories} className="text-sm text-muted hover:text-ink">
          <ArrowLeftIcon size={16} />
          {shared.title}
        </ActionLink>
      </div>

      <section className="flex items-center gap-4 rounded-card border border-line-soft bg-surface p-5">
        <Avatar
          src={data.owner.avatarUrl}
          alt={data.owner.displayName}
          initials={initialsOf(data.owner.displayName)}
          size="md"
          tone={avatarToneFor(data.owner.userId)}
        />
        <div className="min-w-0">
          <h1 className="m-0 font-serif text-2xl font-medium text-ink md:text-3xl">
            {data.owner.displayName}
          </h1>
          <p className="m-0 text-sm text-muted">
            @{data.owner.username}
            {data.owner.myLabel !== null ? ` · ${data.owner.myLabel}` : ''}
          </p>
        </div>
      </section>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {state.items.map((entry) => (
          <SharedItemCard
            key={
              entry.type === 'folder' ? `folder-${entry.folder.id}` : `memory-${entry.memory.id}`
            }
            entry={entry}
          />
        ))}
      </div>

      {state.nextCursor !== null ? (
        <div className="flex justify-center pt-2">
          <Button
            variant="secondary"
            size="sm"
            loading={state.loadingMore}
            onClick={() => void handleLoadMore()}
          >
            {shared.loadMoreItems}
          </Button>
        </div>
      ) : null}
    </div>
  )
}

export function SharedOwnerNotFoundState() {
  const { shared } = memoriesCopy
  return (
    <div className="flex flex-col items-center justify-center gap-4 rounded-card border border-dashed border-line bg-surface px-6 py-16 text-center">
      <div className="flex max-w-sm flex-col gap-1">
        <h1 className="m-0 font-serif text-2xl font-medium text-ink">
          {shared.ownerNotFoundTitle}
        </h1>
        <p className="m-0 text-sm text-muted">{shared.ownerNotFoundDescription}</p>
      </div>
      <ButtonLink href={routes.sharedMemories} variant="secondary" size="sm">
        {shared.backToShared}
      </ButtonLink>
    </div>
  )
}
