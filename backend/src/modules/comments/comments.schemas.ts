import { z } from 'zod'
import {
  COMMENT_BODY_MAX_LENGTH,
  COMMENTS_DEFAULT_LIMIT,
  COMMENTS_MAX_LIMIT,
} from './comments.service'

export const memoryCommentsParamsSchema = z.object({
  memoryId: z.uuid(),
})

export const commentIdParamsSchema = z.object({
  commentId: z.uuid(),
})

export const listCommentsQuerySchema = z.object({
  mediaId: z.uuid().optional(),
  cursor: z.uuid().optional(),
  limit: z.coerce.number().int().min(1).max(COMMENTS_MAX_LIMIT).default(COMMENTS_DEFAULT_LIMIT),
})

export const createCommentBodySchema = z.object({
  body: z
    .string()
    .trim()
    .min(1, 'Write a comment.')
    .max(COMMENT_BODY_MAX_LENGTH, `Use at most ${String(COMMENT_BODY_MAX_LENGTH)} characters.`),
  mediaId: z.uuid().nullable().optional(),
})

export const commentItemSchema = z.object({
  id: z.uuid(),
  body: z.string(),
  author: z.object({
    userId: z.uuid(),
    displayName: z.string(),
    avatarUrl: z.url().nullable(),
  }),
  media: z
    .object({
      id: z.uuid(),
      kind: z.enum(['photo', 'audio', 'video']),
      thumbUrl: z.url().nullable(),
    })
    .nullable(),
  canDelete: z.boolean(),
  createdAt: z.iso.datetime(),
})

export const commentsListResponseSchema = z.object({
  items: z.array(commentItemSchema),
  nextCursor: z.uuid().nullable(),
})
