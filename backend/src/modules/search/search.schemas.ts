import { z } from 'zod'
import {
  SEARCH_DEFAULT_LIMIT,
  SEARCH_MAX_LIMIT,
  SEARCH_QUERY_MAX_LENGTH,
  SEARCH_QUERY_MIN_LENGTH,
} from './search.types'

export const searchQuerySchema = z.object({
  q: z
    .string()
    .trim()
    .min(
      SEARCH_QUERY_MIN_LENGTH,
      `Write at least ${String(SEARCH_QUERY_MIN_LENGTH)} characters to search.`,
    )
    .max(SEARCH_QUERY_MAX_LENGTH, `Use at most ${String(SEARCH_QUERY_MAX_LENGTH)} characters.`)
    .meta({ description: 'Search query (accent and case insensitive).', example: 'abuela' }),
  scope: z
    .enum(['all', 'mine', 'shared'])
    .default('all')
    .meta({ description: 'Search scope.', example: 'all' }),
  limit: z.coerce
    .number()
    .int()
    .min(1)
    .max(SEARCH_MAX_LIMIT)
    .default(SEARCH_DEFAULT_LIMIT)
    .meta({ description: 'Memories page size (1 to 50).', example: 20 }),
  cursor: z.uuid().optional().meta({ description: 'Cursor memory ID for the next page.' }),
})

const searchCoverSchema = z.object({
  mediaId: z.uuid().nullable(),
  url: z.url().nullable(),
  isAuto: z.boolean(),
})

const searchPreviewPersonSchema = z.object({
  displayName: z.string(),
  avatarUrl: z.url().nullable(),
})

const searchOwnerSchema = z.object({
  userId: z.uuid(),
  displayName: z.string(),
  username: z.string(),
  avatarUrl: z.url().nullable(),
  myLabel: z.string().nullable(),
})

const searchFolderAccessSchema = z.object({
  mode: z.enum(['private', 'shared', 'inherited']),
  inheritsAccess: z.boolean(),
  peopleCount: z.number().int().nonnegative(),
  preview: z.array(searchPreviewPersonSchema),
})

const searchMemoryAccessSchema = z.object({
  mode: z.enum(['private', 'shared', 'inherited', 'collab']),
  peopleCount: z.number().int().nonnegative(),
  preview: z.array(searchPreviewPersonSchema),
})

const searchFolderItemSchema = z.object({
  id: z.uuid(),
  name: z.string(),
  parent: z.object({ id: z.uuid(), name: z.string() }).nullable(),
  memoryCount: z.number().int().nonnegative(),
  folderCount: z.number().int().nonnegative(),
  cover: searchCoverSchema.nullable(),
  isMine: z.boolean(),
  owner: searchOwnerSchema.nullable(),
  access: searchFolderAccessSchema.nullable(),
})

const searchMemoryCardSchema = z.object({
  id: z.uuid(),
  title: z.string(),
  excerpt: z.string().nullable(),
  happenedAt: z.iso.date().nullable(),
  happenedAtIsEstimated: z.boolean(),
  place: z.string().nullable(),
  folder: z.object({
    id: z.uuid(),
    path: z.string().nullable(),
  }),
  cover: searchCoverSchema.nullable(),
  counts: z.object({
    photos: z.number().int().nonnegative(),
    videos: z.number().int().nonnegative(),
    audios: z.number().int().nonnegative(),
    comments: z.number().int().nonnegative(),
    likes: z.number().int().nonnegative(),
  }),
  access: searchMemoryAccessSchema.nullable(),
  createdAt: z.iso.datetime(),
})

const searchMemoryMatchSchema = z.object({
  field: z.enum(['place', 'person', 'description']),
  text: z.string(),
})

const searchMemoryItemSchema = z.object({
  card: searchMemoryCardSchema,
  isMine: z.boolean(),
  owner: searchOwnerSchema.nullable(),
  match: searchMemoryMatchSchema.nullable(),
})

export const searchResponseSchema = z.object({
  query: z.string(),
  scope: z.enum(['all', 'mine', 'shared']),
  folders: z.object({
    items: z.array(searchFolderItemSchema),
    hasMore: z.boolean(),
  }),
  memories: z.object({
    items: z.array(searchMemoryItemSchema),
    nextCursor: z.uuid().nullable(),
  }),
  otherScopeHasResults: z.boolean(),
})
