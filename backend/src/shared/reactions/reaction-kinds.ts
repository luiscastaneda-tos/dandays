export const REACTION_KINDS = ['like', 'love', 'haha', 'sad', 'wow'] as const

export type ReactionKindValue = (typeof REACTION_KINDS)[number]

export type ReactionCountsByKind = Readonly<Record<ReactionKindValue, number>>

export function createEmptyReactionCounts(): Record<ReactionKindValue, number> {
  return {
    like: 0,
    love: 0,
    haha: 0,
    sad: 0,
    wow: 0,
  }
}
