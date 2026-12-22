import { z } from 'zod'
import {
  SHARED_GROUPS_DEFAULT_LIMIT,
  SHARED_GROUPS_MAX_LIMIT,
  SHARED_OWNER_DEFAULT_LIMIT,
  SHARED_OWNER_MAX_LIMIT,
} from './shared.service'

export const sharedGroupsQuerySchema = z.object({
  cursor: z.uuid().optional(),
  limit: z.coerce
    .number()
    .int()
    .min(1)
    .max(SHARED_GROUPS_MAX_LIMIT)
    .default(SHARED_GROUPS_DEFAULT_LIMIT),
})

export const sharedOwnerParamsSchema = z.object({
  ownerUserId: z.uuid(),
})

export const sharedByOwnerQuerySchema = z.object({
  cursor: z.string().min(1).max(100).optional(),
  limit: z.coerce
    .number()
    .int()
    .min(1)
    .max(SHARED_OWNER_MAX_LIMIT)
    .default(SHARED_OWNER_DEFAULT_LIMIT),
})

const sharedCoverSchema = z.object({
  mediaId: z.uuid().nullable(),
  url: z.url().nullable(),
  isAuto: z.boolean(),
})

const sharedOwnerSchema = z.object({
  userId: z.uuid(),
  displayName: z.string(),
  username: z.string(),
  avatarUrl: z.url().nullable(),
  myLabel: z.string().nullable(),
})

const sharedItemSchema = z.discriminatedUnion('type', [
  z.object({
    type: z.literal('folder'),
    folder: z.object({
      id: z.uuid(),
      name: z.string(),
      memoryCount: z.number().int().nonnegative(),
      folderCount: z.number().int().nonnegative(),
      cover: sharedCoverSchema.nullable(),
    }),
    myLevel: z.literal('comment'),
  }),
  z.object({
    type: z.literal('memory'),
    memory: z.object({
      id: z.uuid(),
      title: z.string(),
      excerpt: z.string().nullable(),
      happenedAt: z.iso.date().nullable(),
      happenedAtIsEstimated: z.boolean(),
      place: z.string().nullable(),
      folder: z.object({ id: z.uuid(), path: z.string().nullable() }),
      cover: sharedCoverSchema.nullable(),
      counts: z.object({
        photos: z.number().int().nonnegative(),
        videos: z.number().int().nonnegative(),
        audios: z.number().int().nonnegative(),
        comments: z.number().int().nonnegative(),
        likes: z.number().int().nonnegative(),
      }),
      createdAt: z.iso.datetime(),
    }),
    myLevel: z.enum(['comment', 'contribute']),
  }),
])

export const sharedGroupsResponseSchema = z.object({
  groups: z.array(
    z.object({
      owner: sharedOwnerSchema,
      folderCount: z.number().int().nonnegative(),
      memoryCount: z.number().int().nonnegative(),
      items: z.array(sharedItemSchema),
    }),
  ),
  nextCursor: z.uuid().nullable(),
})

export const sharedByOwnerResponseSchema = z.object({
  owner: sharedOwnerSchema,
  folderCount: z.number().int().nonnegative(),
  memoryCount: z.number().int().nonnegative(),
  items: z.array(sharedItemSchema),
  nextCursor: z.string().nullable(),
})
