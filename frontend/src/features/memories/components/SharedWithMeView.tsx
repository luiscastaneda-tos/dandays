'use client'

import { useRouter } from 'next/navigation'
import { useState } from 'react'
import { Avatar } from '@/components/atoms/Avatar'
import { avatarToneFor } from '@/components/atoms/avatar-tone'
import { Button } from '@/components/atoms/Button'
import { ChevronRightIcon, UsersIcon } from '@/components/atoms/icons'
import { ActionLink, ButtonLink } from '@/components/atoms/Link'
import { initialsOf } from '@/lib/initials'
import { routes } from '@/lib/routes'
import { MemoriesHeaderBar } from '@/features/memories/components/MemoriesHeaderBar'
import { MemoriesErrorState } from '@/features/memories/components/MemoriesStates'
import { SharedItemCard } from '@/features/memories/components/SharedItemCard'
import { memoriesCopy } from '@/features/memories/copy'
import { listSharedGroupsPageAction } from '@/features/memories/social-actions'
import type { SharedGroupsData, SharedOwnerGroup } from '@/features/memories/types'
import { useToast } from '@/providers/ToastProvider'

type SharedWithMeViewProps = {
  initialStatus: 'ok' | 'error'
  initialData: SharedGroupsData | null
}

type GroupsState = {
  groups: SharedOwnerGroup[]
  nextCursor: string | null
  loadingMore: boolean
}

export function SharedWithMeView({ initialStatus, initialData }: SharedWithMeViewProps) {
  const router = useRouter()
  const toast = useToast()
  const { shared } = memoriesCopy
  const [state, setState] = useState<GroupsState>({
    groups: initialData?.groups ?? [],
    nextCursor: initialData?.nextCursor ?? null,
    loadingMore: false,
  })

  async function handleLoadMore() {
    if (state.nextCursor === null || state.loadingMore) {
      return
    }
    setState((prev) => ({ ...prev, loadingMore: true }))
    const res = await listSharedGroupsPageAction(state.nextCursor)
    if (!res.ok) {
      toast.error(res.error.message)
      setState((prev) => ({ ...prev, loadingMore: false }))
      return
    }
    setState((prev) => ({
      groups: [...prev.groups, ...res.data.groups],
      nextCursor: res.data.nextCursor,
      loadingMore: false,
    }))
  }

  return (
    <div className="flex flex-1 flex-col gap-6 pb-16 md:pb-4">
      <MemoriesHeaderBar activeTab="shared" />

      {initialStatus === 'error' ? (
        <MemoriesErrorState onRetry={() => router.refresh()} />
      ) : state.groups.length === 0 ? (
        <div className="flex flex-col items-center justify-center gap-4 rounded-card border border-dashed border-line bg-surface px-6 py-16 text-center">
          <div className="flex size-12 items-center justify-center rounded-2xl bg-primary-soft text-primary">
            <UsersIcon size={22} />
          </div>
          <div className="flex max-w-sm flex-col gap-1">
            <h2 className="m-0 font-serif text-2xl font-medium text-ink">{shared.emptyTitle}</h2>
            <p className="m-0 text-sm text-muted">{shared.emptyDescription}</p>
          </div>
          <ButtonLink href={routes.persons} size="sm">
            {shared.emptyCta}
          </ButtonLink>
        </div>
      ) : (
        <div className="flex flex-col gap-8">
          {state.groups.map((group) => (
            <section key={group.owner.userId} className="flex flex-col gap-3.5">
              <div className="flex items-center justify-between gap-3">
                <div className="flex min-w-0 items-center gap-3">
                  <Avatar
                    src={group.owner.avatarUrl}
                    alt={group.owner.displayName}
                    initials={initialsOf(group.owner.displayName)}
                    size="sm"
                    tone={avatarToneFor(group.owner.userId)}
                  />
                  <div className="min-w-0">
                    <h2 className="m-0 truncate font-serif text-xl font-medium text-ink">
                      {group.owner.displayName}
                    </h2>
                    <p className="m-0 truncate text-xs text-muted">
                      {shared.groupSubtitle(
                        group.owner.myLabel,
                        group.folderCount,
                        group.memoryCount,
                      )}
                    </p>
                  </div>
                </div>

                <ActionLink
                  href={routes.sharedByOwner(group.owner.userId)}
                  className="flex-none text-xs text-primary hover:underline"
                >
                  {shared.viewAll}
                  <ChevronRightIcon size={14} />
                </ActionLink>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
                {group.items.map((entry) => (
                  <SharedItemCard
                    key={
                      entry.type === 'folder'
                        ? `folder-${entry.folder.id}`
                        : `memory-${entry.memory.id}`
                    }
                    entry={entry}
                  />
                ))}
              </div>
            </section>
          ))}

          {state.nextCursor !== null ? (
            <div className="flex justify-center pt-2">
              <Button
                variant="secondary"
                size="sm"
                loading={state.loadingMore}
                onClick={() => void handleLoadMore()}
              >
                {shared.loadMoreGroups}
              </Button>
            </div>
          ) : null}
        </div>
      )}
    </div>
  )
}
