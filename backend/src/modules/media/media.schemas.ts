import { z } from 'zod'
import { REACTION_KINDS } from '../../shared/reactions/reaction-kinds'
import { MEDIA_GALLERY_DEFAULT_LIMIT, MEDIA_GALLERY_MAX_LIMIT } from './media.service'

export const mediaMemoryParamsSchema = z.object({
  memoryId: z.uuid(),
})

export const mediaIdParamsSchema = z.object({
  mediaId: z.uuid(),
})

export const listMediaQuerySchema = z.object({
  cursor: z.uuid().optional(),
  limit: z.coerce
    .number()
    .int()
    .min(1)
    .max(MEDIA_GALLERY_MAX_LIMIT)
    .default(MEDIA_GALLERY_DEFAULT_LIMIT),
})

export const createUploadBatchBodySchema = z.object({
  files: z
    .array(
      z.object({
        kind: z.enum(['photo', 'audio', 'video']),
        contentType: z.string().trim().min(1),
        sizeBytes: z.number().int().positive(),
      }),
    )
    .min(1, 'Select at least one file.'),
})

export const signedMediaUploadResponseSchema = z.object({
  items: z.array(
    z.object({
      mediaId: z.uuid(),
      path: z.string(),
      uploadUrl: z.url(),
      token: z.string(),
    }),
  ),
})

export const mediaGalleryItemSchema = z.object({
  id: z.uuid(),
  kind: z.enum(['photo', 'audio', 'video']),
  url: z.url().nullable(),
  uploadedBy: z.object({
    userId: z.uuid(),
    displayName: z.string(),
    avatarUrl: z.url().nullable(),
  }),
  isCover: z.boolean(),
  counts: z.object({
    comments: z.number().int().nonnegative(),
    likes: z.number().int().nonnegative(),
  }),
  likedByMe: z.boolean(),
  myReaction: z.enum(REACTION_KINDS).nullable(),
  reactionCounts: z.object({
    like: z.number().int().nonnegative(),
    love: z.number().int().nonnegative(),
    haha: z.number().int().nonnegative(),
    sad: z.number().int().nonnegative(),
    wow: z.number().int().nonnegative(),
  }),
  canDelete: z.boolean(),
  createdAt: z.iso.datetime(),
})

export const mediaGalleryResponseSchema = z.object({
  items: z.array(mediaGalleryItemSchema),
  nextCursor: z.uuid().nullable(),
})
