import { z } from 'zod'
import { REACTION_KINDS } from '../../shared/reactions/reaction-kinds'
import {
  MEMORIES_DEFAULT_LIMIT,
  MEMORIES_MAX_LIMIT,
  MEMORY_DESCRIPTION_MAX_LENGTH,
  MEMORY_EMOTIONS,
  MEMORY_EMOTIONS_MAX_COUNT,
  MEMORY_MENTIONS_MAX_COUNT,
  MEMORY_PLACE_MAX_LENGTH,
  MEMORY_PRIVACY_MAX_GRANTS,
  MEMORY_TITLE_MAX_LENGTH,
} from './memories.types'

const memoryTitleSchema = z
  .string()
  .trim()
  .min(1, 'Write a title.')
  .max(MEMORY_TITLE_MAX_LENGTH, `Use at most ${String(MEMORY_TITLE_MAX_LENGTH)} characters.`)
  .meta({ description: 'Memory title.', example: 'Los 60 de mamá' })

const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max, `Use at most ${String(max)} characters.`)
    .transform((value) => (value === '' ? null : value))
    .nullable()
    .optional()

const emotionSchema = z.enum(MEMORY_EMOTIONS).meta({
  description: 'An emotion felt about this memory.',
  example: 'alegria',
})

const emotionsSchema = z
  .array(emotionSchema)
  .max(MEMORY_EMOTIONS_MAX_COUNT, `Use at most ${String(MEMORY_EMOTIONS_MAX_COUNT)} emotions.`)

const happenedAtSchema = z.iso.date('Use YYYY-MM-DD format.').nullable().optional()

const coverSchema = z.object({
  mediaId: z.uuid().nullable(),
  url: z.url().nullable(),
  isAuto: z.boolean(),
})

const previewPersonSchema = z.object({
  displayName: z.string(),
  avatarUrl: z.url().nullable(),
})

const memoryCountsSchema = z.object({
  photos: z.number().int().nonnegative(),
  videos: z.number().int().nonnegative(),
  audios: z.number().int().nonnegative(),
  comments: z.number().int().nonnegative(),
  likes: z.number().int().nonnegative(),
})

export const memoryParamsSchema = z.object({
  memoryId: z.uuid(),
})

export const folderMemoriesParamsSchema = z.object({
  folderId: z.uuid(),
})

export const listMemoriesQuerySchema = z.object({
  sort: z.enum(['recent', 'happened']).default('recent'),
  limit: z.coerce.number().int().min(1).max(MEMORIES_MAX_LIMIT).default(MEMORIES_DEFAULT_LIMIT),
  cursor: z.uuid().optional(),
  folderId: z.uuid().optional(),
  year: z.coerce.number().int().min(1900).max(2100).optional(),
})

export const listFolderMemoriesQuerySchema = z.object({
  sort: z.enum(['recent', 'happened']).default('recent'),
  limit: z.coerce.number().int().min(1).max(MEMORIES_MAX_LIMIT).default(MEMORIES_DEFAULT_LIMIT),
  cursor: z.uuid().optional(),
})

const memoryViewModeSchema = z.enum(['only_me', 'inherit', 'contacts', 'selected'])
const memoryUploadModeSchema = z.enum(['only_me', 'inherit', 'contacts', 'selected'])

const privacyGrantInputSchema = z.union([
  z.object({ personId: z.uuid() }).strict(),
  z.object({ tagId: z.uuid() }).strict(),
])

const createMemoryPrivacySchema = z.object({
  viewMode: memoryViewModeSchema,
  uploadMode: memoryUploadModeSchema,
  viewGrants: z.array(privacyGrantInputSchema).max(MEMORY_PRIVACY_MAX_GRANTS),
  uploadGrants: z.array(privacyGrantInputSchema).max(MEMORY_PRIVACY_MAX_GRANTS),
  public: z.boolean(),
})

export const createMemoryBodySchema = z.object({
  folderId: z.uuid(),
  title: memoryTitleSchema,
  description: optionalText(MEMORY_DESCRIPTION_MAX_LENGTH),
  happenedAt: happenedAtSchema,
  place: optionalText(MEMORY_PLACE_MAX_LENGTH),
  emotions: emotionsSchema.optional(),
  mentionPersonIds: z.array(z.uuid()).max(MEMORY_MENTIONS_MAX_COUNT).optional(),
  privacy: createMemoryPrivacySchema.optional(),
})

export const updateMemoryBodySchema = z
  .object({
    folderId: z.uuid().optional(),
    title: memoryTitleSchema.optional(),
    description: optionalText(MEMORY_DESCRIPTION_MAX_LENGTH),
    happenedAt: happenedAtSchema,
    place: optionalText(MEMORY_PLACE_MAX_LENGTH),
    emotions: emotionsSchema.optional(),
  })
  .refine(
    (data) =>
      data.folderId !== undefined ||
      data.title !== undefined ||
      data.description !== undefined ||
      data.happenedAt !== undefined ||
      data.place !== undefined ||
      data.emotions !== undefined,
    { error: 'Send at least one field to update.' },
  )

export const replaceMentionsBodySchema = z.object({
  personIds: z.array(z.uuid()).max(MEMORY_MENTIONS_MAX_COUNT),
})

export const memoryCoverUploadUrlBodySchema = z.object({
  contentType: z.string().trim().min(1),
  sizeBytes: z.number().int().positive(),
})

export const memoryCoverUploadUrlResponseSchema = z.object({
  uploadUrl: z.url(),
  storageKey: z.string(),
  expiresIn: z.number().int().positive(),
})

export const setMemoryCoverBodySchema = z.object({
  mediaId: z.uuid().nullable().optional(),
  storageKey: z.string().trim().min(1).nullable().optional(),
})

export const memoryCardSchema = z.object({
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
  cover: coverSchema.nullable(),
  counts: memoryCountsSchema,
  access: z
    .object({
      mode: z.enum(['private', 'shared', 'inherited', 'collab']),
      peopleCount: z.number().int().nonnegative(),
      preview: z.array(previewPersonSchema),
    })
    .nullable(),
  createdAt: z.iso.datetime(),
})

export const memoriesListResponseSchema = z.object({
  items: z.array(memoryCardSchema),
  nextCursor: z.uuid().nullable(),
})

export const memoryYearsQuerySchema = z.object({
  folderId: z.uuid().optional(),
})

export const memoryYearsResponseSchema = z.object({
  items: z.array(
    z.object({
      year: z.number().int(),
      count: z.number().int().nonnegative(),
    }),
  ),
})

export const personMemoriesParamsSchema = z.object({
  personId: z.uuid(),
})

export const personMemoriesQuerySchema = z.object({
  sharedBy: z.enum(['all', 'me', 'them']).default('all'),
  cursor: z.uuid().optional(),
  limit: z.coerce.number().int().min(1).max(MEMORIES_MAX_LIMIT).default(MEMORIES_DEFAULT_LIMIT),
})

export const personMemoriesResponseSchema = z.object({
  items: z.array(
    z.object({
      card: memoryCardSchema,
      sharedBy: z.enum(['me', 'them']),
      owner: z.object({
        userId: z.uuid(),
        displayName: z.string(),
        avatarUrl: z.url().nullable(),
      }),
    }),
  ),
  counts: z.object({
    all: z.number().int().nonnegative(),
    me: z.number().int().nonnegative(),
    them: z.number().int().nonnegative(),
  }),
  nextCursor: z.uuid().nullable(),
})

export const onThisDayQuerySchema = z.object({
  date: z.iso
    .date('Use YYYY-MM-DD format.')
    .meta({ description: "Today's date in the user's time zone.", example: '2026-12-15' }),
  exclude: z.uuid().optional().meta({
    description: 'Memory to skip when picking a random one ("show another").',
  }),
})

export const onThisDayResponseSchema = z.object({
  match: z.enum(['day', 'week', 'random', 'none']).meta({
    description:
      'day: same day and month in earlier years. week: within 7 days of it. random: any earlier memory. none: nothing to show.',
  }),
  emptyReason: z.enum(['no_memories', 'only_this_year']).nullable(),
  items: z.array(
    z.object({
      card: memoryCardSchema,
      yearsAgo: z.number().int().positive(),
      isMine: z.boolean(),
      owner: z.object({
        userId: z.uuid(),
        displayName: z.string(),
        avatarUrl: z.url().nullable(),
      }),
    }),
  ),
})

export const memoryMentionSchema = z.object({
  personId: z.uuid(),
  displayName: z.string(),
  avatarUrl: z.url().nullable(),
})

export const memoryDetailSchema = z.object({
  id: z.uuid(),
  title: z.string(),
  description: z.string().nullable(),
  happenedAt: z.iso.date().nullable(),
  place: z.string().nullable(),
  emotions: z.array(emotionSchema),
  folder: z.object({ id: z.uuid(), name: z.string().nullable() }),
  breadcrumbs: z.array(z.object({ id: z.uuid(), name: z.string() })),
  owner: z.object({
    userId: z.uuid(),
    displayName: z.string(),
    username: z.string(),
    avatarUrl: z.url().nullable(),
  }),
  cover: coverSchema.nullable(),
  mentions: z.array(memoryMentionSchema).nullable(),
  counts: memoryCountsSchema,
  likes: z.object({
    likedByMe: z.boolean(),
    myReaction: z.enum(REACTION_KINDS).nullable(),
    reactionCounts: z.object({
      like: z.number().int().nonnegative(),
      love: z.number().int().nonnegative(),
      haha: z.number().int().nonnegative(),
      sad: z.number().int().nonnegative(),
      wow: z.number().int().nonnegative(),
    }),
    preview: z.array(previewPersonSchema),
  }),
  contributions: z.array(
    z.object({
      user: z.object({
        userId: z.uuid(),
        displayName: z.string(),
        avatarUrl: z.url().nullable(),
      }),
      photos: z.number().int().nonnegative(),
      videos: z.number().int().nonnegative(),
      audios: z.number().int().nonnegative(),
    }),
  ),
  storageBytes: z.number().int().nonnegative().nullable(),
  access: z
    .object({
      viewMode: memoryViewModeSchema,
      uploadMode: memoryUploadModeSchema,
      isPublic: z.boolean(),
      inherited: z
        .object({
          fromFolder: z.object({ id: z.uuid(), name: z.string() }),
          peopleCount: z.number().int().nonnegative(),
        })
        .nullable(),
      direct: z.object({
        comment: z.number().int().nonnegative(),
        contribute: z.number().int().nonnegative(),
      }),
      peopleCount: z.number().int().nonnegative(),
      preview: z.array(previewPersonSchema),
    })
    .nullable(),
  viewer: z.object({
    role: z.enum(['owner', 'contribute', 'comment']),
    canEdit: z.boolean(),
    canUpload: z.boolean(),
    canDeleteMedia: z.boolean(),
    canShare: z.boolean(),
    canMention: z.boolean(),
  }),
  createdAt: z.iso.datetime(),
  updatedAt: z.iso.datetime(),
})

export const replaceMentionsResponseSchema = z.object({
  mentions: z.array(memoryMentionSchema),
})

export const setMemoryCoverResponseSchema = z.object({
  cover: coverSchema.nullable(),
})
