'use client'

import { useEffect, useReducer, type FormEvent } from 'react'
import { Avatar } from '@/components/atoms/Avatar'
import { avatarToneFor } from '@/components/atoms/avatar-tone'
import { Button } from '@/components/atoms/Button'
import { SendIcon } from '@/components/atoms/icons'
import { Input } from '@/components/atoms/Input'
import { UnstyledButton } from '@/components/atoms/UnstyledButton'
import { InlineAlert } from '@/components/molecules/InlineAlert'
import { Modal } from '@/components/molecules/Modal'
import { formatRelativeTime } from '@/lib/format-date'
import { initialsOf } from '@/lib/initials'
import { MediaTileContent } from '@/features/memories/components/MediaTileContent'
import { memoriesCopy } from '@/features/memories/copy'
import {
  galleryQuickCommentsReducer,
  INITIAL_GALLERY_QUICK_COMMENTS_STATE,
} from '@/features/memories/hooks/galleryQuickComments.reducer'
import { REACTION_KINDS } from '@/features/memories/reactions'
import { createCommentAction, listCommentsAction } from '@/features/memories/social-actions'
import type { MediaItem, ReactionKind } from '@/features/memories/types'
import { useToast } from '@/providers/ToastProvider'

type GalleryQuickCommentSheetProps = {
  memoryId: string
  item: MediaItem | null
  mode: 'desktop' | 'mobile'
  reacting?: boolean
  onClose: () => void
  onOpenLightbox: (mediaId: string) => void
  onReact: (mediaId: string, kind: ReactionKind | null) => void
  onCommentAdded: (mediaId: string) => void
}

export function GalleryQuickCommentSheet({
  memoryId,
  item,
  mode,
  reacting = false,
  onClose,
  onOpenLightbox,
  onReact,
  onCommentAdded,
}: GalleryQuickCommentSheetProps) {
  const toast = useToast()
  const { comments, folderDialogs, likes, memoryDetail } = memoriesCopy
  const [state, dispatch] = useReducer(
    galleryQuickCommentsReducer,
    INITIAL_GALLERY_QUICK_COMMENTS_STATE,
  )
  const itemId = item?.id ?? null

  useEffect(() => {
    if (itemId === null) {
      dispatch({ type: 'reset' })
      return
    }
    let cancelled = false
    dispatch({ type: 'load_start', mediaId: itemId })
    void listCommentsAction(memoryId, { mediaId: itemId, limit: 2 }).then((res) => {
      if (cancelled) {
        return
      }
      if (!res.ok) {
        dispatch({
          type: 'load_error',
          mediaId: itemId,
          message: res.error.message || memoryDetail.quickCommentsError,
        })
        return
      }
      dispatch({ type: 'load_success', mediaId: itemId, items: res.data.items })
    })
    return () => {
      cancelled = true
    }
  }, [itemId, memoryDetail.quickCommentsError, memoryId])

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (item === null || state.submitting) {
      return
    }
    const body = state.draft.trim()
    if (body === '') {
      return
    }
    dispatch({ type: 'submit_start' })
    const res = await createCommentAction(memoryId, { body, mediaId: item.id })
    if (!res.ok) {
      dispatch({ type: 'submit_error', message: res.error.message })
      toast.error(res.error.message)
      return
    }
    dispatch({ type: 'submit_success', item: res.data })
    onCommentAdded(item.id)
  }

  return (
    <Modal
      open={item !== null}
      title={memoryDetail.quickCommentsTitle}
      closeLabel={folderDialogs.close}
      onClose={onClose}
      size="sm"
    >
      {item === null ? null : (
        <div className="flex flex-col gap-4">
          <div className="flex items-center justify-between gap-3 rounded-2xl border border-line-soft bg-canvas/70 p-2.5">
            <div className="flex min-w-0 items-center gap-2.5">
              <div className="relative size-12 shrink-0 overflow-hidden rounded-xl bg-canvas">
                <MediaTileContent item={item} />
              </div>
              <div className="min-w-0">
                <p className="m-0 truncate text-xs font-semibold text-ink">
                  {item.uploadedBy.displayName}
                </p>
                <p className="m-0 text-[11px] text-muted">
                  {comments.heading(item.counts.comments)}
                </p>
              </div>
            </div>
            <Button
              variant="secondary"
              size="sm"
              onClick={() => {
                onClose()
                onOpenLightbox(item.id)
              }}
              className="shrink-0"
            >
              {mode === 'mobile' ? memoryDetail.viewLarge : memoryDetail.openPhotoButton}
            </Button>
          </div>

          {mode === 'mobile' ? (
            <div
              role="group"
              aria-label={likes.pickerAriaLabel}
              className="flex items-center justify-between gap-1 rounded-full border border-line-soft bg-canvas/70 p-1.5"
            >
              {REACTION_KINDS.map((kind) => {
                const meta = likes.reactions[kind]
                const isCurrent = item.myReaction === kind
                const count = item.reactionCounts[kind]
                return (
                  <UnstyledButton
                    key={kind}
                    disabled={reacting}
                    aria-label={meta.label}
                    aria-pressed={isCurrent}
                    title={meta.label}
                    onClick={() => onReact(item.id, isCurrent ? null : kind)}
                    className={`inline-flex h-9 flex-1 items-center justify-center gap-1 rounded-full text-base transition-transform hover:scale-105 ${
                      isCurrent ? 'bg-primary-soft ring-2 ring-primary/40' : 'hover:bg-surface'
                    }`}
                  >
                    <span aria-hidden="true">{meta.emoji}</span>
                    {count > 0 ? (
                      <span className="text-xs font-medium text-ink-soft">{count}</span>
                    ) : null}
                  </UnstyledButton>
                )
              })}
            </div>
          ) : null}

          {state.error !== null ? <InlineAlert>{state.error}</InlineAlert> : null}

          {state.loading ? (
            <div className="flex flex-col gap-2">
              {[0, 1].map((index) => (
                <div key={index} className="h-12 animate-pulse rounded-2xl bg-canvas" />
              ))}
            </div>
          ) : state.items.length === 0 ? (
            <p className="m-0 py-2 text-center text-xs text-muted">
              {memoryDetail.quickCommentsEmpty}
            </p>
          ) : (
            <ul className="m-0 flex list-none flex-col gap-2.5 p-0">
              {state.items.map((comment) => (
                <li key={comment.id} className="flex items-start gap-2.5">
                  <Avatar
                    src={comment.author.avatarUrl}
                    alt={comment.author.displayName}
                    initials={initialsOf(comment.author.displayName)}
                    tone={avatarToneFor(comment.author.userId)}
                    size="xs"
                    className="mt-0.5 flex-none"
                  />
                  <div className="min-w-0 flex-1 rounded-2xl bg-canvas/80 px-3 py-2">
                    <div className="flex items-baseline gap-2">
                      <span className="truncate text-xs font-semibold text-ink">
                        {comment.author.displayName}
                      </span>
                      <span className="shrink-0 text-[11px] text-muted">
                        {formatRelativeTime(comment.createdAt)}
                      </span>
                    </div>
                    <p className="mt-0.5 mb-0 text-sm leading-snug whitespace-pre-wrap text-ink-soft">
                      {comment.body}
                    </p>
                  </div>
                </li>
              ))}
            </ul>
          )}

          <form onSubmit={(event) => void handleSubmit(event)} className="flex items-center gap-2">
            <Input
              size="sm"
              maxLength={2000}
              aria-label={comments.placeholder}
              placeholder={comments.placeholder}
              value={state.draft}
              onChange={(event) => dispatch({ type: 'set_draft', value: event.target.value })}
              className="flex-1"
            />
            <Button
              type="submit"
              size="sm"
              loading={state.submitting}
              disabled={state.draft.trim() === ''}
              aria-label={comments.send}
            >
              <SendIcon size={15} />
            </Button>
          </form>
        </div>
      )}
    </Modal>
  )
}
