import type { LikeStateData, ReactionCounts, ReactionKind } from '@/features/memories/types'

export const REACTION_KINDS: readonly ReactionKind[] = ['like', 'love', 'haha', 'sad', 'wow']

export const EMPTY_REACTION_COUNTS: ReactionCounts = {
  like: 0,
  love: 0,
  haha: 0,
  sad: 0,
  wow: 0,
}

export function applyOptimisticReactionCounts(
  currentCounts: ReactionCounts,
  prevReaction: ReactionKind | null,
  nextReaction: ReactionKind | null,
): ReactionCounts {
  const next = { ...currentCounts }
  if (prevReaction !== null) {
    next[prevReaction] = Math.max(0, next[prevReaction] - 1)
  }
  if (nextReaction !== null) {
    next[nextReaction] += 1
  }
  return next
}

export function buildOptimisticLikeState(
  current: Pick<LikeStateData, 'myReaction' | 'likeCount' | 'reactionCounts'>,
  nextReaction: ReactionKind | null,
): LikeStateData {
  const delta =
    current.myReaction === null && nextReaction !== null
      ? 1
      : current.myReaction !== null && nextReaction === null
        ? -1
        : 0
  return {
    myReaction: nextReaction,
    likedByMe: nextReaction !== null,
    likeCount: Math.max(0, current.likeCount + delta),
    reactionCounts: applyOptimisticReactionCounts(
      current.reactionCounts,
      current.myReaction,
      nextReaction,
    ),
  }
}

export function getTopReactionKinds(
  reactionCounts: ReactionCounts,
  limit = REACTION_KINDS.length,
): ReactionKind[] {
  return REACTION_KINDS.filter((kind) => reactionCounts[kind] > 0)
    .sort((a, b) => reactionCounts[b] - reactionCounts[a])
    .slice(0, limit)
}
