'use client'

import type { ReactNode } from 'react'
import { HeartIcon, MessageSquareIcon } from '@/components/atoms/icons'
import { UnstyledButton } from '@/components/atoms/UnstyledButton'
import { memoriesCopy } from '@/features/memories/copy'
import { getTopReactionKinds, REACTION_KINDS } from '@/features/memories/reactions'
import type { MediaItem, ReactionKind } from '@/features/memories/types'

type GalleryTileQuickActionsProps = {
  item: MediaItem
  reacting?: boolean
  wrapperClassName?: string
  frameClassName?: string
  onReact: (kind: ReactionKind | null) => void
  onOpenDesktopComments: () => void
  onOpenMobileSheet: () => void
  children: ReactNode
}

export function GalleryTileQuickActions({
  item,
  reacting = false,
  wrapperClassName = '',
  frameClassName = '',
  onReact,
  onOpenDesktopComments,
  onOpenMobileSheet,
  children,
}: GalleryTileQuickActionsProps) {
  const { likes, memoryDetail } = memoriesCopy
  const topKinds = getTopReactionKinds(item.reactionCounts, 3)
  const hasSummary = item.counts.likes > 0 || item.counts.comments > 0

  return (
    <div className={`group flex flex-col gap-1.5 ${wrapperClassName}`.trim()}>
      <div className={`relative w-full ${frameClassName}`.trim()}>
        {children}

        <div className="pointer-events-none absolute right-2 bottom-2 left-2 z-10 hidden items-center sm:flex">
          {hasSummary ? (
            <div className="inline-flex items-center gap-1.5 rounded-full bg-ink/75 px-2.5 py-1 text-[11px] font-medium text-on-primary shadow-sm backdrop-blur-xs transition-opacity group-focus-within:opacity-0 group-hover:opacity-0">
              {item.counts.likes > 0 ? (
                <span className="inline-flex items-center gap-1">
                  <span className="inline-flex items-center -space-x-0.5" aria-hidden="true">
                    {topKinds.map((kind) => (
                      <span key={kind}>{likes.reactions[kind].emoji}</span>
                    ))}
                  </span>
                  <span>{item.counts.likes}</span>
                </span>
              ) : null}
              {item.counts.comments > 0 ? (
                <span className="inline-flex items-center gap-1">
                  <MessageSquareIcon size={11} />
                  <span>{item.counts.comments}</span>
                </span>
              ) : null}
            </div>
          ) : null}

          <div
            role="group"
            aria-label={memoryDetail.tileQuickActionsAria}
            className="pointer-events-auto absolute bottom-0 left-0 flex max-w-full flex-wrap items-center gap-0.5 rounded-full bg-ink/85 p-1 text-on-primary opacity-0 shadow-sm backdrop-blur-xs transition-opacity group-focus-within:opacity-100 group-hover:opacity-100 focus-within:opacity-100"
          >
            {REACTION_KINDS.map((kind) => {
              const meta = likes.reactions[kind]
              const isCurrent = item.myReaction === kind
              return (
                <UnstyledButton
                  key={kind}
                  disabled={reacting}
                  aria-label={meta.label}
                  aria-pressed={isCurrent}
                  title={meta.label}
                  onClick={(event) => {
                    event.stopPropagation()
                    onReact(isCurrent ? null : kind)
                  }}
                  className={`inline-flex size-6 items-center justify-center rounded-full text-xs transition-transform hover:scale-115 ${
                    isCurrent
                      ? 'bg-primary text-on-primary ring-1 ring-on-primary/70'
                      : 'hover:bg-on-primary/15'
                  }`}
                >
                  <span aria-hidden="true">{meta.emoji}</span>
                </UnstyledButton>
              )
            })}

            <UnstyledButton
              aria-label={memoryDetail.tileQuickCommentAria(item.counts.comments)}
              title={memoryDetail.tileQuickCommentLabel}
              onClick={(event) => {
                event.stopPropagation()
                onOpenDesktopComments()
              }}
              className="inline-flex h-6 items-center gap-1 rounded-full px-1.5 text-[11px] font-medium text-on-primary transition-colors hover:bg-on-primary/15"
            >
              <MessageSquareIcon size={12} />
              {item.counts.comments > 0 ? <span>{item.counts.comments}</span> : null}
            </UnstyledButton>
          </div>
        </div>
      </div>

      <div className="flex sm:hidden">
        <UnstyledButton
          aria-label={memoryDetail.tileMobilePillAria(item.counts.likes, item.counts.comments)}
          onClick={onOpenMobileSheet}
          className="inline-flex max-w-full items-center gap-2 rounded-full border border-line-soft bg-canvas/85 px-2.5 py-1 text-[11px] font-medium text-ink-soft transition-colors hover:border-line hover:text-ink"
        >
          {item.counts.likes > 0 ? (
            <span className="inline-flex items-center gap-1">
              <span className="inline-flex items-center -space-x-0.5" aria-hidden="true">
                {topKinds.map((kind) => (
                  <span key={kind}>{likes.reactions[kind].emoji}</span>
                ))}
              </span>
              <span>{item.counts.likes}</span>
            </span>
          ) : (
            <span className="inline-flex items-center text-muted">
              <HeartIcon size={12} />
            </span>
          )}
          {item.counts.comments > 0 ? (
            <span className="inline-flex items-center gap-1">
              <MessageSquareIcon size={12} />
              <span>{item.counts.comments}</span>
            </span>
          ) : (
            <span className="inline-flex items-center gap-1 text-muted">
              <MessageSquareIcon size={12} />
              {item.counts.likes === 0 ? <span>{memoryDetail.tileQuickActionsShort}</span> : null}
            </span>
          )}
        </UnstyledButton>
      </div>
    </div>
  )
}
