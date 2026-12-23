'use client'

import { useReducer } from 'react'
import {
  deleteMediaAction,
  listMemoryMediaPageAction,
  setMemoryCoverAction,
} from '@/features/memories/actions'
import { memoriesCopy } from '@/features/memories/copy'
import {
  applyMediaLikeOverrides,
  createInitialMediaGalleryState,
  mediaGalleryReducer,
} from '@/features/memories/hooks/mediaGallery.reducer'
import type { MediaFilter, MediaGrouping } from '@/features/memories/media-gallery'
import { buildOptimisticLikeState } from '@/features/memories/reactions'
import { setMediaReactionAction } from '@/features/memories/social-actions'
import type {
  LikeStateData,
  MediaItem,
  MediaListData,
  ReactionKind,
} from '@/features/memories/types'
import { useToast } from '@/providers/ToastProvider'

export function useMediaGallery({
  memoryId,
  folderId,
  initial,
  onMutated,
}: {
  memoryId: string
  folderId: string
  initial: MediaListData
  onMutated: () => void
}) {
  const toast = useToast()
  const { gallery, toasts } = memoriesCopy
  const seedKey = `${memoryId}:${initial.items.map((item) => item.id).join(',')}`
  const [state, dispatch] = useReducer(
    mediaGalleryReducer,
    createInitialMediaGalleryState(seedKey, initial.nextCursor),
  )
  const synced = state.seedKey === seedKey
  const extra = synced ? state.extra : []
  const removedIds = synced ? state.removedIds : []
  const likeOverrides = synced ? state.likeOverrides : {}
  const commentDeltas = synced ? state.commentDeltas : {}
  const nextCursor = synced ? state.nextCursor : initial.nextCursor
  const items = applyMediaLikeOverrides(
    [...initial.items, ...extra].filter((item) => !removedIds.includes(item.id)),
    likeOverrides,
    commentDeltas,
  )
  const quickCommentItem =
    state.quickSheet === null
      ? null
      : (items.find((item) => item.id === state.quickSheet?.mediaId) ?? null)
  const quickCommentTarget =
    quickCommentItem !== null && state.quickSheet !== null
      ? { item: quickCommentItem, mode: state.quickSheet.mode }
      : null

  function syncSeed() {
    if (!synced) {
      dispatch({ type: 'reset', seedKey, nextCursor: initial.nextCursor })
    }
  }

  async function loadMore() {
    if (nextCursor === null || state.loadingMore) {
      return
    }
    syncSeed()
    dispatch({ type: 'load_start' })
    const res = await listMemoryMediaPageAction(memoryId, nextCursor)
    if (!res.ok) {
      dispatch({ type: 'load_error' })
      toast.error(res.error.message)
      return
    }
    dispatch({ type: 'load_success', items: res.data.items, nextCursor: res.data.nextCursor })
  }

  async function deleteSelected() {
    const targets = state.selectedIds
    if (targets.length === 0 || state.busy !== null) {
      return
    }
    syncSeed()
    dispatch({ type: 'busy_start', busy: 'delete' })
    const removed: string[] = []
    for (const mediaId of targets) {
      const res = await deleteMediaAction(mediaId, memoryId, folderId)
      if (res.ok) {
        removed.push(mediaId)
      }
    }
    dispatch({ type: 'removed', mediaIds: removed })
    dispatch({ type: 'busy_end' })
    if (removed.length === targets.length) {
      toast.success(gallery.deleted(removed.length))
      dispatch({ type: 'stop_selecting' })
    } else {
      toast.error(gallery.deletePartial(removed.length, targets.length))
    }
    if (removed.length > 0) {
      onMutated()
    }
  }

  async function setSelectedAsCover() {
    const mediaId = state.selectedIds[0]
    if (state.selectedIds.length !== 1 || mediaId === undefined || state.busy !== null) {
      return
    }
    dispatch({ type: 'busy_start', busy: 'cover' })
    const res = await setMemoryCoverAction(memoryId, folderId, { mediaId })
    dispatch({ type: 'busy_end' })
    if (!res.ok) {
      toast.error(res.error.message)
      return
    }
    toast.success(toasts.coverUpdated)
    dispatch({ type: 'stop_selecting' })
    onMutated()
  }

  async function reactToTile(item: MediaItem, nextKind: ReactionKind | null) {
    if (state.reactingIds.includes(item.id)) {
      return
    }
    syncSeed()
    const previousOverride = likeOverrides[item.id]
    const optimistic = buildOptimisticLikeState(
      {
        myReaction: item.myReaction,
        likeCount: item.counts.likes,
        reactionCounts: item.reactionCounts,
      },
      nextKind,
    )
    dispatch({ type: 'optimistic_react', mediaId: item.id, like: optimistic })
    const res = await setMediaReactionAction(item.id, memoryId, nextKind)
    if (!res.ok) {
      dispatch({ type: 'revert_react', mediaId: item.id, previous: previousOverride })
      toast.error(toasts.likeFailed)
      return
    }
    dispatch({ type: 'commit_react', mediaId: item.id, like: res.data })
  }

  return {
    items,
    hasMore: nextCursor !== null,
    loadingMore: state.loadingMore,
    filter: state.filter,
    grouping: state.grouping,
    selecting: state.selecting,
    selectedIds: state.selectedIds,
    busy: state.busy,
    reactingIds: state.reactingIds,
    quickCommentTarget,
    loadMore,
    resetExtra: () => dispatch({ type: 'reset', seedKey, nextCursor: initial.nextCursor }),
    deleteSelected,
    setSelectedAsCover,
    reactToTile,
    adjustCommentCount: (mediaId: string, delta: number) => {
      syncSeed()
      dispatch({ type: 'adjust_comment_count', mediaId, delta })
    },
    openQuickComment: (mediaId: string, mode: 'desktop' | 'mobile') =>
      dispatch({ type: 'open_quick_sheet', mediaId, mode }),
    closeQuickComment: () => dispatch({ type: 'close_quick_sheet' }),
    setFilter: (filter: MediaFilter) => dispatch({ type: 'set_filter', filter }),
    setGrouping: (grouping: MediaGrouping) => dispatch({ type: 'set_grouping', grouping }),
    startSelecting: () => dispatch({ type: 'start_selecting' }),
    stopSelecting: () => dispatch({ type: 'stop_selecting' }),
    toggleSelected: (mediaId: string) => dispatch({ type: 'toggle_selected', mediaId }),
    updateMediaLike: (mediaId: string, like: LikeStateData) => {
      syncSeed()
      dispatch({ type: 'update_like', mediaId, like })
    },
  }
}
