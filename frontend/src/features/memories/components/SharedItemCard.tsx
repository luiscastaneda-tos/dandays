'use client'

import NextLink from 'next/link'
import { FolderIcon, HeartIcon, MessageSquareIcon, PhotoIcon } from '@/components/atoms/icons'
import { formatAddedDate, formatCalendarDateShort } from '@/lib/format-date'
import { routes } from '@/lib/routes'
import { CoverArt } from '@/features/memories/components/CoverArt'
import { memoriesCopy } from '@/features/memories/copy'
import type { SharedItemEntry } from '@/features/memories/types'

function SharedLevelPill({ level }: { level: 'comment' | 'contribute' }) {
  const { shared } = memoriesCopy
  if (level === 'contribute') {
    return (
      <span className="inline-flex items-center rounded-full bg-success-soft px-2.5 py-1 text-[11px] font-medium text-success">
        {shared.levelContributeBadge}
      </span>
    )
  }
  return (
    <span className="inline-flex items-center rounded-full bg-primary-soft px-2.5 py-1 text-[11px] font-medium text-primary">
      {shared.levelCommentBadge}
    </span>
  )
}

export function SharedItemCard({ entry }: { entry: SharedItemEntry }) {
  if (entry.type === 'folder') {
    const { folder } = entry
    const meta = memoriesCopy.counts.folderMeta(folder.memoryCount, folder.folderCount)
    return (
      <article className="flex flex-col overflow-hidden rounded-memo border border-line-soft bg-surface transition-[border-color,box-shadow] hover:border-line hover:shadow-sm">
        <NextLink
          href={routes.folderDetail(folder.id)}
          aria-label={folder.name}
          className="flex flex-1 flex-col focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
        >
          <CoverArt
            src={folder.cover?.url ?? null}
            alt={folder.name}
            seed={folder.id}
            className="aspect-[16/10] w-full"
          />
          <div className="flex flex-1 flex-col gap-2.5 p-3.5">
            <div className="flex flex-col gap-0.5">
              <div className="flex items-center gap-1.5 text-ink">
                <FolderIcon size={15} className="flex-none text-muted" />
                <h3 className="m-0 truncate text-[15px] font-semibold text-ink">{folder.name}</h3>
              </div>
              <p className="m-0 text-xs text-muted">{meta}</p>
            </div>
            <div className="mt-auto">
              <SharedLevelPill level={entry.myLevel} />
            </div>
          </div>
        </NextLink>
      </article>
    )
  }

  const { memory } = entry
  const dateLabel = formatCalendarDateShort(memory.happenedAt) ?? formatAddedDate(memory.createdAt)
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
          {memory.excerpt !== null ? (
            <p className="m-0 line-clamp-2 text-[13px] leading-relaxed text-ink-soft">
              {memory.excerpt}
            </p>
          ) : null}
          <div className="mt-auto flex flex-col gap-2.5 pt-2">
            <div className="flex items-center gap-3 text-xs text-muted">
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
            <div>
              <SharedLevelPill level={entry.myLevel} />
            </div>
          </div>
        </div>
      </NextLink>
    </article>
  )
}
