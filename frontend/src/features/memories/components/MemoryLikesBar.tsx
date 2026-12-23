'use client'

import { useCallback, useReducer, useRef } from 'react'
import { Avatar } from '@/components/atoms/Avatar'
import { avatarToneFor } from '@/components/atoms/avatar-tone'
import { Button } from '@/components/atoms/Button'
import { Chip } from '@/components/atoms/Chip'
import { HeartIcon } from '@/components/atoms/icons'
import { UnstyledButton } from '@/components/atoms/UnstyledButton'
import { AvatarStack } from '@/components/molecules/AvatarStack'
import { Modal } from '@/components/molecules/Modal'
import { useDismissibleLayer } from '@/hooks/useDismissibleLayer'
import { initialsOf } from '@/lib/initials'
import { memoriesCopy } from '@/features/memories/copy'
import { memoryLikesReducer } from '@/features/memories/hooks/memoryLikes.reducer'
import { EMPTY_REACTION_COUNTS, REACTION_KINDS } from '@/features/memories/reactions'
import {
  listLikesAction,
  setMediaReactionAction,
  setMemoryReactionAction,
} from '@/features/memories/social-actions'
import type { LikeStateData, ReactionCounts, ReactionKind } from '@/features/memories/types'
import { useToast } from '@/providers/ToastProvider'

type MemoryLikesBarProps = {
  memoryId: string
  mediaId?: string
  initialLiked: boolean
  initialMyReaction?: ReactionKind | null
  initialReactionCounts?: ReactionCounts
  initialCount: number
  commentCount?: number
  previewPeople?: readonly { displayName: string; avatarUrl: string | null }[]
  onLikeChange?: (next: LikeStateData) => void
}

export function MemoryLikesBar({
  memoryId,
  mediaId,
  initialLiked,
  initialMyReaction,
  initialReactionCounts,
  initialCount,
  commentCount,
  previewPeople = [],
  onLikeChange,
}: MemoryLikesBarProps) {
  const toast = useToast()
  const { comments, folderDialogs, likes, toasts } = memoriesCopy
  const pickerRef = useRef<HTMLDivElement | null>(null)
  const likesRequestRef = useRef(0)
  const [state, dispatch] = useReducer(memoryLikesReducer, {
    myReaction: initialMyReaction !== undefined ? initialMyReaction : initialLiked ? 'like' : null,
    count: initialCount,
    reactionCounts: initialReactionCounts ?? EMPTY_REACTION_COUNTS,
    pickerOpen: false,
    toggling: false,
    modalOpen: false,
    activeKind: null,
    loadingList: false,
    loadingMore: false,
    people: [],
    nextCursor: null,
  })

  const handleDismissPicker = useCallback(() => {
    dispatch({ type: 'close_picker' })
  }, [])

  useDismissibleLayer(pickerRef, state.pickerOpen, handleDismissPicker)

  async function handleSelectReaction(nextReaction: ReactionKind | null) {
    if (state.toggling) {
      return
    }
    const prevReaction = state.myReaction
    const prevCount = state.count
    const prevReactionCounts = state.reactionCounts
    dispatch({ type: 'optimistic_react', nextReaction })
    const res =
      mediaId === undefined
        ? await setMemoryReactionAction(memoryId, nextReaction)
        : await setMediaReactionAction(mediaId, memoryId, nextReaction)
    if (!res.ok) {
      dispatch({
        type: 'revert_react',
        myReaction: prevReaction,
        count: prevCount,
        reactionCounts: prevReactionCounts,
      })
      toast.error(toasts.likeFailed)
      return
    }
    dispatch({
      type: 'commit_react',
      myReaction: res.data.myReaction,
      count: res.data.likeCount,
      reactionCounts: res.data.reactionCounts,
    })
    onLikeChange?.(res.data)
  }

  async function handleOpenWhoLiked() {
    const requestId = ++likesRequestRef.current
    dispatch({ type: 'open_modal' })
    const res = await listLikesAction(memoryId, { mediaId })
    if (likesRequestRef.current !== requestId) {
      return
    }
    if (!res.ok) {
      dispatch({ type: 'list_error' })
      toast.error(res.error.message)
      return
    }
    dispatch({ type: 'list_success', items: res.data.items, nextCursor: res.data.nextCursor })
  }

  async function handleSelectTab(kind: ReactionKind | null) {
    if (state.activeKind === kind && !state.loadingList) {
      return
    }
    const requestId = ++likesRequestRef.current
    dispatch({ type: 'select_tab', kind })
    const res = await listLikesAction(memoryId, {
      mediaId,
      ...(kind !== null ? { kind } : {}),
    })
    if (likesRequestRef.current !== requestId) {
      return
    }
    if (!res.ok) {
      dispatch({ type: 'list_error' })
      toast.error(res.error.message)
      return
    }
    dispatch({ type: 'list_success', items: res.data.items, nextCursor: res.data.nextCursor })
  }

  async function handleLoadMore() {
    if (state.nextCursor === null || state.loadingMore) {
      return
    }
    const requestId = ++likesRequestRef.current
    dispatch({ type: 'list_more_start' })
    const res = await listLikesAction(memoryId, {
      mediaId,
      ...(state.activeKind !== null ? { kind: state.activeKind } : {}),
      cursor: state.nextCursor,
    })
    if (likesRequestRef.current !== requestId) {
      return
    }
    if (!res.ok) {
      dispatch({ type: 'list_error' })
      toast.error(res.error.message)
      return
    }
    dispatch({
      type: 'list_more_success',
      items: res.data.items,
      nextCursor: res.data.nextCursor,
    })
  }

  const activeReactionMeta = state.myReaction !== null ? likes.reactions[state.myReaction] : null
  const activeBreakdowns = REACTION_KINDS.filter((kind) => state.reactionCounts[kind] > 0)

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-divider-soft pt-4">
        <div className="flex flex-wrap items-center gap-2.5">
          <div ref={pickerRef} className="relative inline-flex">
            <Chip
              selected={state.myReaction !== null}
              aria-haspopup="true"
              aria-expanded={state.pickerOpen}
              aria-pressed={state.myReaction !== null}
              onClick={() => dispatch({ type: 'toggle_picker' })}
            >
              {activeReactionMeta !== null ? (
                <>
                  <span aria-hidden="true">{activeReactionMeta.emoji}</span>
                  <span>
                    {state.count > 0
                      ? `${activeReactionMeta.label} · ${String(state.count)}`
                      : activeReactionMeta.label}
                  </span>
                </>
              ) : (
                <>
                  <HeartIcon size={15} />
                  <span>
                    {state.count > 0
                      ? `${likes.reactLabel} · ${String(state.count)}`
                      : likes.reactLabel}
                  </span>
                </>
              )}
            </Chip>

            {state.pickerOpen ? (
              <div
                role="group"
                aria-label={likes.pickerAriaLabel}
                className="absolute bottom-full left-0 z-30 mb-2 flex items-center gap-1 rounded-full border border-line-soft bg-surface p-1.5 shadow-memo"
              >
                {REACTION_KINDS.map((kind) => {
                  const meta = likes.reactions[kind]
                  const isCurrent = state.myReaction === kind
                  return (
                    <UnstyledButton
                      key={kind}
                      aria-label={meta.label}
                      aria-pressed={isCurrent}
                      title={meta.label}
                      onClick={() => void handleSelectReaction(isCurrent ? null : kind)}
                      className={`inline-flex size-9 items-center justify-center rounded-full text-lg transition-transform hover:scale-115 ${
                        isCurrent ? 'bg-primary-soft ring-2 ring-primary/40' : 'hover:bg-canvas'
                      }`}
                    >
                      <span aria-hidden="true">{meta.emoji}</span>
                    </UnstyledButton>
                  )
                })}
              </div>
            ) : null}
          </div>

          {state.count > 0 ? (
            <Button
              variant="ghost"
              size="sm"
              aria-label={likes.whoLikedButton(state.count)}
              onClick={() => void handleOpenWhoLiked()}
              className="min-h-0 gap-2 px-1.5 py-1 text-xs text-muted hover:text-ink"
            >
              {previewPeople.length > 0 ? (
                <AvatarStack
                  items={previewPeople.map((person, index) => ({
                    id: `${person.displayName}-${String(index)}`,
                    label: person.displayName,
                    avatarUrl: person.avatarUrl,
                  }))}
                  totalCount={state.count}
                  ariaLabel={likes.whoLikedButton(state.count)}
                />
              ) : null}
              {activeBreakdowns.length > 0 ? (
                <span className="inline-flex items-center gap-1.5">
                  {activeBreakdowns.map((kind) => (
                    <span
                      key={kind}
                      title={likes.reactions[kind].label}
                      className="inline-flex items-center gap-0.5 text-xs text-ink-soft"
                    >
                      <span aria-hidden="true">{likes.reactions[kind].emoji}</span>
                      <span>{state.reactionCounts[kind]}</span>
                    </span>
                  ))}
                </span>
              ) : (
                <span>{likes.whoLikedButton(state.count)}</span>
              )}
            </Button>
          ) : null}
        </div>

        {commentCount !== undefined ? (
          <span className="text-xs font-medium text-muted">{comments.heading(commentCount)}</span>
        ) : null}
      </div>

      <Modal
        open={state.modalOpen}
        title={likes.whoLikedTitle}
        closeLabel={folderDialogs.close}
        onClose={() => dispatch({ type: 'close_modal' })}
        size="sm"
      >
        {state.count > 0 || activeBreakdowns.length > 0 ? (
          <div
            role="tablist"
            aria-label={likes.tabsAriaLabel}
            className="mb-3 flex flex-wrap gap-1.5 border-b border-divider-soft pb-3"
          >
            <Chip
              role="tab"
              size="sm"
              selected={state.activeKind === null}
              aria-selected={state.activeKind === null}
              onClick={() => void handleSelectTab(null)}
            >
              {likes.allTab(state.count)}
            </Chip>
            {activeBreakdowns.map((kind) => {
              const meta = likes.reactions[kind]
              const kindCount = state.reactionCounts[kind]
              const isSelected = state.activeKind === kind
              return (
                <Chip
                  key={kind}
                  role="tab"
                  size="sm"
                  selected={isSelected}
                  aria-selected={isSelected}
                  aria-label={likes.reactionTabAriaLabel(meta.label, kindCount)}
                  onClick={() => void handleSelectTab(kind)}
                >
                  <span aria-hidden="true">{meta.emoji}</span>
                  <span>{kindCount}</span>
                </Chip>
              )
            })}
          </div>
        ) : null}

        {state.loadingList ? (
          <div className="flex flex-col gap-2.5 py-2">
            {[0, 1, 2].map((index) => (
              <div key={index} className="h-11 animate-pulse rounded-xl bg-canvas" />
            ))}
          </div>
        ) : state.people.length === 0 ? (
          <p className="m-0 py-4 text-center text-sm text-muted">{likes.empty}</p>
        ) : (
          <div className="flex flex-col gap-3">
            <ul className="m-0 flex max-h-72 list-none flex-col gap-2 overflow-y-auto p-0">
              {state.people.map((person) => {
                const reactionMeta = likes.reactions[person.kind]
                return (
                  <li key={person.userId} className="flex items-center gap-3 py-1">
                    <Avatar
                      src={person.avatarUrl}
                      alt={person.displayName}
                      initials={initialsOf(person.displayName)}
                      tone={avatarToneFor(person.userId)}
                      size="xs"
                    />
                    <div className="min-w-0 flex-1">
                      <p className="m-0 truncate text-sm font-medium text-ink">
                        {person.displayName}
                      </p>
                      <p className="m-0 truncate text-xs text-muted">@{person.username}</p>
                    </div>
                    <span
                      title={reactionMeta.label}
                      aria-label={reactionMeta.label}
                      className="text-lg leading-none"
                    >
                      {reactionMeta.emoji}
                    </span>
                  </li>
                )
              })}
            </ul>
            {state.nextCursor !== null ? (
              <div className="flex justify-center">
                <Button
                  variant="secondary"
                  size="sm"
                  loading={state.loadingMore}
                  onClick={() => void handleLoadMore()}
                >
                  {likes.loadMore}
                </Button>
              </div>
            ) : null}
          </div>
        )}
      </Modal>
    </>
  )
}
