'use client'

import NextLink from 'next/link'
import { HeartIcon, MessageSquareIcon, PhotoIcon } from '@/components/atoms/icons'
import { AvatarStack } from '@/components/molecules/AvatarStack'
import { formatAddedDate, formatCalendarDateShort } from '@/lib/format-date'
import { routes } from '@/lib/routes'
import { CoverArt } from '@/features/memories/components/CoverArt'
import { PrivacyBadge } from '@/features/memories/components/PrivacyBadge'
import { memoriesCopy } from '@/features/memories/copy'
import type { MemorySummary } from '@/features/memories/types'

type MemoryCardProps = {
  memory: MemorySummary
  showFolderName?: boolean
}

export function MemoryCard({ memory, showFolderName = false }: MemoryCardProps) {
  const dateLabel = formatCalendarDateShort(memory.happenedAt) ?? formatAddedDate(memory.createdAt)
  const stackItems =
    memory.access?.preview.map((person, index) => ({
      id: `${person.displayName}-${String(index)}`,
      label: person.displayName,
      avatarUrl: person.avatarUrl,
    })) ?? []
  const viewerNames = memory.access?.preview.map((person) => person.displayName) ?? []

  return (
    <article className="flex flex-col overflow-hidden rounded-memo border border-line-soft bg-surface transition-[border-color,box-shadow] hover:border-line hover:shadow-sm">
      <NextLink
        href={routes.memoryDetail(memory.id)}
        aria-label={memory.title}
        className="flex flex-1 flex-col focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
      >
        <CoverArt
          src={memory.cover?.url ?? null}
          alt={memory.title}
          seed={memory.id}
          className="aspect-[16/10] w-full"
        />

        <div className="flex flex-1 flex-col gap-2 p-4">
          <p className="m-0 text-[11px] font-semibold tracking-[0.04em] text-muted uppercase">
            {dateLabel}
          </p>

          <h3 className="m-0 line-clamp-2 font-serif text-[19px] leading-snug font-medium text-ink">
            {memory.title}
          </h3>

          {showFolderName && memory.folder.path !== null ? (
            <p className="m-0 truncate text-xs text-muted">{memory.folder.path}</p>
          ) : null}

          {memory.excerpt !== null ? (
            <p className="m-0 line-clamp-2 text-[13px] leading-relaxed text-ink-soft">
              {memory.excerpt}
            </p>
          ) : null}

          <div className="mt-auto flex flex-col gap-2.5 pt-2">
            <div className="flex items-center justify-between gap-2 text-xs text-muted">
              <div className="flex items-center gap-3">
                <span className="inline-flex items-center gap-1">
                  <PhotoIcon size={14} />
                  {memory.counts.photos + memory.counts.videos + memory.counts.audios}
                </span>
                <span className="inline-flex items-center gap-1">
                  <MessageSquareIcon size={14} />
                  {memory.counts.comments}
                </span>
                <span className="inline-flex items-center gap-1">
                  <HeartIcon size={14} />
                  {memory.counts.likes}
                </span>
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

            {memory.access !== null ? (
              <PrivacyBadge
                access={memory.access}
                entity="memory"
                inheritedFolderName={
                  showFolderName && memory.folder.path !== null ? memory.folder.path : undefined
                }
                showAvatars={false}
              />
            ) : null}
          </div>
        </div>
      </NextLink>
    </article>
  )
}
