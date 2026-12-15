'use client'

import { useReducer } from 'react'
import { Avatar, avatarToneFor } from '@/components/atoms/Avatar'
import { Button } from '@/components/atoms/Button'
import { Chip } from '@/components/atoms/Chip'
import { HeartIcon } from '@/components/atoms/icons'
import { AvatarStack } from '@/components/molecules/AvatarStack'
import { Modal } from '@/components/molecules/Modal'
import { initialsOf } from '@/lib/initials'
import { memoriesCopy } from '@/features/memories/copy'
import {
  listLikesAction,
  toggleMediaLikeAction,
  toggleMemoryLikeAction,
} from '@/features/memories/social-actions'
import type { LikePersonItem } from '@/features/memories/types'
import { useToast } from '@/providers/ToastProvider'

type LikesState = {
  liked: boolean
  count: number
  toggling: boolean
  modalOpen: boolean
  loadingList: boolean
  loadingMore: boolean
  people: LikePersonItem[]
  nextCursor: string | null
}

type LikesAction =
  | { type: 'optimistic_toggle'; nextLiked: boolean }
  | { type: 'commit_toggle'; liked: boolean; count: number }
  | { type: 'revert_toggle'; liked: boolean; count: number }
  | { type: 'open_modal' }
  | { type: 'close_modal' }
  | { type: 'list_success'; items: LikePersonItem[]; nextCursor: string | null }
  | { type: 'list_more_start' }
  | { type: 'list_more_success'; items: LikePersonItem[]; nextCursor: string | null }
  | { type: 'list_error' }

function likesReducer(state: LikesState, action: LikesAction): LikesState {
  switch (action.type) {
    case 'optimistic_toggle':
      return {
        ...state,
        liked: action.nextLiked,
        count: Math.max(0, state.count + (action.nextLiked ? 1 : -1)),
        toggling: true,
      }
    case 'commit_toggle':
      return { ...state, liked: action.liked, count: action.count, toggling: false }
    case 'revert_toggle':
      return { ...state, liked: action.liked, count: action.count, toggling: false }
    case 'open_modal':
      return { ...state, modalOpen: true, loadingList: true }
    case 'close_modal':
      return { ...state, modalOpen: false }
    case 'list_success':
      return {
        ...state,
        loadingList: false,
        people: action.items,
        nextCursor: action.nextCursor,
      }
    case 'list_more_start':
      return { ...state, loadingMore: true }
    case 'list_more_success':
      return {
        ...state,
        loadingMore: false,
        people: [...state.people, ...action.items],
        nextCursor: action.nextCursor,
      }
    case 'list_error':
      return { ...state, loadingList: false, loadingMore: false }
  }
}

type MemoryLikesBarProps = {
  memoryId: string
  mediaId?: string
  initialLiked: boolean
  initialCount: number
  commentCount?: number
  previewPeople?: readonly { displayName: string; avatarUrl: string | null }[]
}

export function MemoryLikesBar({
  memoryId,
  mediaId,
  initialLiked,
  initialCount,
  commentCount,
  previewPeople = [],
}: MemoryLikesBarProps) {
  const toast = useToast()
  const { comments, folderDialogs, likes, toasts } = memoriesCopy
  const [state, dispatch] = useReducer(likesReducer, {
    liked: initialLiked,
    count: initialCount,
    toggling: false,
    modalOpen: false,
    loadingList: false,
    loadingMore: false,
    people: [],
    nextCursor: null,
  })

  async function handleToggle() {
    if (state.toggling) {
      return
    }
    const prevLiked = state.liked
    const prevCount = state.count
    const nextLiked = !prevLiked
    dispatch({ type: 'optimistic_toggle', nextLiked })
    const res =
      mediaId === undefined
        ? await toggleMemoryLikeAction(memoryId, nextLiked)
        : await toggleMediaLikeAction(mediaId, memoryId, nextLiked)
    if (!res.ok) {
      dispatch({ type: 'revert_toggle', liked: prevLiked, count: prevCount })
      toast.error(toasts.likeFailed)
      return
    }
    dispatch({
      type: 'commit_toggle',
      liked: res.data.likedByMe,
      count: res.data.likeCount,
    })
  }

  async function handleOpenWhoLiked() {
    dispatch({ type: 'open_modal' })
    const res = await listLikesAction(memoryId, { mediaId })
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
    dispatch({ type: 'list_more_start' })
    const res = await listLikesAction(memoryId, { mediaId, cursor: state.nextCursor })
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

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-divider-soft pt-4">
        <div className="flex flex-wrap items-center gap-2.5">
          <Chip
            selected={state.liked}
            aria-pressed={state.liked}
            onClick={() => void handleToggle()}
          >
            <HeartIcon size={15} className={state.liked ? 'fill-current' : ''} />
            <span>{likes.buttonLabel(state.count)}</span>
          </Chip>

          {state.count > 0 ? (
            <Button
              variant="ghost"
              size="sm"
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
              <span>{likes.whoLikedButton(state.count)}</span>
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
              {state.people.map((person) => (
                <li key={person.userId} className="flex items-center gap-3 py-1">
                  <Avatar
                    src={person.avatarUrl}
                    alt={person.displayName}
                    initials={initialsOf(person.displayName)}
                    tone={avatarToneFor(person.userId)}
                    size="xs"
                  />
                  <div className="min-w-0">
                    <p className="m-0 truncate text-sm font-medium text-ink">
                      {person.displayName}
                    </p>
                    <p className="m-0 truncate text-xs text-muted">@{person.username}</p>
                  </div>
                </li>
              ))}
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
