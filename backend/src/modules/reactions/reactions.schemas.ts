import { z } from 'zod'
import { LIKES_DEFAULT_LIMIT, LIKES_MAX_LIMIT } from './reactions.service'

export const memoryLikeParamsSchema = z.object({
  memoryId: z.uuid(),
})

export const mediaLikeParamsSchema = z.object({
  mediaId: z.uuid(),
})

export const listLikesQuerySchema = z.object({
  mediaId: z.uuid().optional(),
  cursor: z.uuid().optional(),
  limit: z.coerce.number().int().min(1).max(LIKES_MAX_LIMIT).default(LIKES_DEFAULT_LIMIT),
})

export const likeStateResponseSchema = z.object({
  likeCount: z.number().int().nonnegative(),
  likedByMe: z.boolean(),
})

export const likePersonSchema = z.object({
  userId: z.uuid(),
  displayName: z.string(),
  username: z.string(),
  avatarUrl: z.url().nullable(),
  createdAt: z.iso.datetime(),
})

export const likesListResponseSchema = z.object({
  items: z.array(likePersonSchema),
  nextCursor: z.uuid().nullable(),
})
