'use client'

import Image from 'next/image'
import { useEffect, useReducer, type FormEvent } from 'react'
import { Avatar } from '@/components/atoms/Avatar'
import { avatarToneFor } from '@/components/atoms/avatar-tone'
import { Button } from '@/components/atoms/Button'
import { SendIcon } from '@/components/atoms/icons'
import { Textarea } from '@/components/atoms/Textarea'
import { UnstyledButton } from '@/components/atoms/UnstyledButton'
import { DropdownMenu } from '@/components/molecules/DropdownMenu'
import { InlineAlert } from '@/components/molecules/InlineAlert'
import { formatRelativeTime } from '@/lib/format-date'
import { initialsOf } from '@/lib/initials'
import { memoriesCopy } from '@/features/memories/copy'
import {
  commentsListReducer,
  createInitialCommentsState,
} from '@/features/memories/hooks/commentsList.reducer'
import {
  createCommentAction,
  deleteCommentAction,
  listCommentsAction,
} from '@/features/memories/social-actions'
import type { CommentItem } from '@/features/memories/types'
import { useProfile } from '@/providers/ProfileProvider'
import { useToast } from '@/providers/ToastProvider'

type MemoryCommentsSectionProps = {
  memoryId: string
  mediaId?: string
  compact?: boolean
  initialComments?: { items: CommentItem[]; nextCursor: string | null }
  onOpenPhoto?: (mediaId: string) => void
  onCountChange?: (delta: number) => void
}

export function MemoryCommentsSection({
  memoryId,
  mediaId,
  compact = false,
  initialComments,
  onOpenPhoto,
  onCountChange,
}: MemoryCommentsSectionProps) {
  const profile = useProfile()
  const toast = useToast()
  const { comments, toasts } = memoriesCopy
  const [state, dispatch] = useReducer(
    commentsListReducer,
    initialComments,
    createInitialCommentsState,
  )

  useEffect(() => {
    if (initialComments !== undefined) {
      return
    }
    let cancelled = false
    dispatch({ type: 'load_start' })
    void listCommentsAction(memoryId, { mediaId }).then((res) => {
      if (cancelled) {
        return
      }
      if (!res.ok) {
        dispatch({ type: 'load_error', message: res.error.message })
        return
      }
      dispatch({
        type: 'load_success',
        items: res.data.items,
        nextCursor: res.data.nextCursor,
      })
    })
    return () => {
      cancelled = true
    }
  }, [initialComments, mediaId, memoryId])

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const body = state.draft.trim()
    if (body === '' || state.submitting) {
      return
    }
    const tempId = `temp-${String(Date.now())}`
    const optimistic: CommentItem = {
      id: tempId,
      body,
      author: {
        userId: profile.id,
        displayName: profile.displayName,
        avatarUrl: profile.avatarUrl,
      },
      media: null,
      canDelete: true,
      createdAt: new Date().toISOString(),
    }
    dispatch({ type: 'optimistic_add', item: optimistic })
    const res = await createCommentAction(memoryId, {
      body,
      mediaId: mediaId ?? null,
    })
    if (!res.ok) {
      dispatch({
        type: 'revert_add',
        tempId,
        draft: body,
        message: res.error.message,
      })
      toast.error(res.error.message)
      return
    }
    dispatch({ type: 'confirm_add', tempId, saved: res.data })
    onCountChange?.(1)
  }

  async function handleDelete(commentId: string) {
    dispatch({ type: 'remove_item', commentId })
    const res = await deleteCommentAction(commentId, memoryId)
    if (!res.ok) {
      toast.error(res.error.message)
      const reloaded = await listCommentsAction(memoryId, { mediaId })
      if (reloaded.ok) {
        dispatch({
          type: 'load_success',
          items: reloaded.data.items,
          nextCursor: reloaded.data.nextCursor,
        })
      }
      return
    }
    toast.success(toasts.commentDeleted)
    onCountChange?.(-1)
  }

  async function handleLoadMore() {
    if (state.nextCursor === null || state.loadingMore) {
      return
    }
    dispatch({ type: 'load_more_start' })
    const res = await listCommentsAction(memoryId, { mediaId, cursor: state.nextCursor })
    if (!res.ok) {
      dispatch({ type: 'load_more_error' })
      toast.error(res.error.message)
      return
    }
    dispatch({
      type: 'load_more_success',
      items: res.data.items,
      nextCursor: res.data.nextCursor,
    })
  }

  return (
    <div className="flex flex-col gap-4">
      {!compact ? (
        <h2 className="m-0 font-serif text-xl font-medium text-ink">
          {comments.heading(state.items.length)}
        </h2>
      ) : null}

      {state.error !== null ? <InlineAlert>{state.error}</InlineAlert> : null}

      {state.loadingInitial ? (
        <div className="flex flex-col gap-2.5">
          {[0, 1].map((index) => (
            <div key={index} className="h-14 animate-pulse rounded-2xl bg-canvas" />
          ))}
        </div>
      ) : state.items.length === 0 ? (
        <p className="m-0 text-sm text-muted">{comments.empty}</p>
      ) : (
        <ul
          className={`m-0 flex list-none flex-col gap-3 p-0 ${
            compact ? 'max-h-[42vh] overflow-y-auto pr-1' : ''
          }`}
        >
          {state.items.map((comment) => {
            const isTemp = comment.id.startsWith('temp-')
            const showPhotoRef =
              mediaId === undefined && comment.media !== null && onOpenPhoto !== undefined
            return (
              <li
                key={comment.id}
                className={`flex items-start gap-2.5 ${isTemp ? 'opacity-70' : ''}`}
              >
                <Avatar
                  src={comment.author.avatarUrl}
                  alt={comment.author.displayName}
                  initials={initialsOf(comment.author.displayName)}
                  tone={avatarToneFor(comment.author.userId)}
                  size="xs"
                  className="mt-0.5 flex-none"
                />
                <div className="min-w-0 flex-1 rounded-2xl bg-canvas/80 px-3.5 py-2.5">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <span className="text-xs font-semibold text-ink">
                        {comment.author.displayName}
                      </span>
                      <span className="ml-2 text-[11px] text-muted">
                        {formatRelativeTime(comment.createdAt)}
                      </span>
                    </div>
                    {comment.canDelete && !isTemp ? (
                      <DropdownMenu
                        triggerLabel={comments.menuLabel}
                        items={[
                          {
                            id: 'delete',
                            label: comments.deleteLabel,
                            danger: true,
                            onSelect: () => void handleDelete(comment.id),
                          },
                        ]}
                      />
                    ) : null}
                  </div>
                  <p className="mt-1 mb-0 text-sm leading-relaxed whitespace-pre-wrap text-ink-soft">
                    {comment.body}
                  </p>
                  {showPhotoRef && comment.media !== null ? (
                    <UnstyledButton
                      onClick={() => {
                        if (comment.media !== null) {
                          onOpenPhoto(comment.media.id)
                        }
                      }}
                      className="mt-2 inline-flex items-center gap-2 rounded-xl border border-line-soft bg-surface px-2 py-1 text-xs font-medium text-primary hover:border-primary/40"
                    >
                      {comment.media.thumbUrl !== null ? (
                        <span className="relative size-6 overflow-hidden rounded-md bg-canvas">
                          <Image
                            src={comment.media.thumbUrl}
                            alt=""
                            fill
                            unoptimized
                            className="object-cover"
                          />
                        </span>
                      ) : null}
                      <span>{comments.onPhoto}</span>
                    </UnstyledButton>
                  ) : null}
                </div>
              </li>
            )
          })}
        </ul>
      )}

      {state.nextCursor !== null ? (
        <div className="flex justify-center">
          <Button
            variant="ghost"
            size="sm"
            loading={state.loadingMore}
            onClick={() => void handleLoadMore()}
          >
            {comments.loadMore}
          </Button>
        </div>
      ) : null}

      <form onSubmit={(event) => void handleSubmit(event)} className="flex flex-col gap-1.5">
        <div className="flex items-end gap-2">
          <Textarea
            rows={compact ? 2 : 2}
            maxLength={2000}
            aria-label={comments.placeholder}
            placeholder={comments.placeholder}
            value={state.draft}
            onChange={(event) => dispatch({ type: 'set_draft', value: event.target.value })}
            className="min-h-[44px] flex-1 py-2.5 text-sm"
          />
          <Button
            type="submit"
            size="sm"
            loading={state.submitting}
            disabled={state.draft.trim() === ''}
            aria-label={comments.send}
          >
            <SendIcon size={15} />
            {compact ? null : <span>{comments.send}</span>}
          </Button>
        </div>
        <p className="m-0 text-[11px] text-muted">{comments.cannotEditNote}</p>
      </form>
    </div>
  )
}
