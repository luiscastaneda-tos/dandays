import { z } from 'zod'
import { REACTION_KINDS } from '../../shared/reactions/reaction-kinds'
import { LIKES_DEFAULT_LIMIT, LIKES_MAX_LIMIT } from './reactions.service'

export const reactionKindSchema = z.enum(REACTION_KINDS)

export const setReactionBodySchema = z
  .object({
    kind: reactionKindSchema.default('like'),
  })
  .optional()

export const reactionCountsSchema = z.object({
  like: z.number().int().nonnegative(),
  love: z.number().int().nonnegative(),
  haha: z.number().int().nonnegative(),
  sad: z.number().int().nonnegative(),
  wow: z.number().int().nonnegative(),
})

export const memoryLikeParamsSchema = z.object({
  memoryId: z.uuid(),
})

export const mediaLikeParamsSchema = z.object({
  mediaId: z.uuid(),
})

export const listLikesQuerySchema = z.object({
  mediaId: z.uuid().optional(),
  kind: reactionKindSchema.optional(),
  cursor: z.uuid().optional(),
  limit: z.coerce.number().int().min(1).max(LIKES_MAX_LIMIT).default(LIKES_DEFAULT_LIMIT),
})

export const likeStateResponseSchema = z.object({
  likeCount: z.number().int().nonnegative(),
  likedByMe: z.boolean(),
  myReaction: reactionKindSchema.nullable(),
  reactionCounts: reactionCountsSchema,
})

export const likePersonSchema = z.object({
  userId: z.uuid(),
  displayName: z.string(),
  username: z.string(),
  avatarUrl: z.url().nullable(),
  kind: reactionKindSchema,
  createdAt: z.iso.datetime(),
})

export const likesListResponseSchema = z.object({
  items: z.array(likePersonSchema),
  nextCursor: z.uuid().nullable(),
})
