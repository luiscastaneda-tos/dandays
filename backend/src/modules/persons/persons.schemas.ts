import { z } from 'zod'
import {
  avatarPathSchema,
  avatarUploadBodySchema,
  avatarUploadSchema,
} from '../../shared/storage/avatar.schemas'
import {
  PERSON_NICKNAME_MAX_LENGTH,
  PERSON_RELATIONSHIP_MAX_LENGTH,
  PERSON_TAGS_MAX_COUNT,
  PERSONS_DEFAULT_LIMIT,
  PERSONS_MAX_LIMIT,
} from './persons.service'

const nicknameSchema = z
  .string()
  .trim()
  .min(1, 'Write a nickname.')
  .max(PERSON_NICKNAME_MAX_LENGTH, `Use at most ${String(PERSON_NICKNAME_MAX_LENGTH)} characters.`)
  .meta({ description: 'Nickname given by the account.', example: 'Ana de la prepa' })

const relationshipSchema = z
  .string()
  .trim()
  .max(
    PERSON_RELATIONSHIP_MAX_LENGTH,
    `Use at most ${String(PERSON_RELATIONSHIP_MAX_LENGTH)} characters.`,
  )
  .transform((value) => (value === '' ? null : value))
  .meta({ description: 'Optional relationship label.', example: 'Prima' })

const birthdaySchema = z.iso
  .date('Use YYYY-MM-DD format.')
  .meta({ description: 'Optional birthday (YYYY-MM-DD).', example: '1995-04-18' })

const tagIdsSchema = z
  .array(z.uuid())
  .max(PERSON_TAGS_MAX_COUNT, `Assign at most ${String(PERSON_TAGS_MAX_COUNT)} tags.`)

const personTagSchema = z.object({
  id: z.uuid(),
  name: z.string().meta({ example: 'familia' }),
})

const linkedUserSchema = z.object({
  id: z.uuid(),
  username: z.string().meta({ example: 'ana.ruiz' }),
  displayName: z.string().meta({ example: 'Ana Ruiz' }),
  avatarUrl: z.url().nullable(),
})

const pendingLinkSchema = z.object({
  linkRequestId: z.uuid(),
  toUser: z.object({
    id: z.uuid(),
    username: z.string().meta({ example: 'ana.ruiz' }),
    displayName: z.string().meta({ example: 'Ana Ruiz' }),
  }),
  sentAt: z.iso.datetime(),
})

export const personSchema = z
  .object({
    id: z.uuid(),
    nickname: z.string().nullable().meta({ example: 'Ana de la prepa' }),
    relationship: z.string().nullable().meta({ example: 'Prima' }),
    birthday: z.iso.date().nullable().meta({ example: '1995-04-18' }),
    displayName: z.string().meta({ example: 'Ana de la prepa' }),
    avatarUrl: z.url().nullable(),
    hasCustomAvatar: z.boolean(),
    linkedUser: linkedUserSchema.nullable(),
    pendingLink: pendingLinkSchema.nullable(),
    tags: z.array(personTagSchema),
    createdAt: z.iso.datetime(),
    updatedAt: z.iso.datetime(),
  })
  .meta({ description: 'A person record owned by the active account.' })

export const personsListSchema = z
  .object({
    items: z.array(personSchema),
    nextCursor: z.uuid().nullable(),
    summary: z.object({
      total: z.number().int().nonnegative(),
      linked: z.number().int().nonnegative(),
      unlinked: z.number().int().nonnegative(),
    }),
  })
  .meta({ description: 'Paginated list of persons in the active account with link summary.' })

export const personParamsSchema = z.object({
  personId: z.uuid(),
})

export const listPersonsQuerySchema = z.object({
  q: z
    .string()
    .trim()
    .max(80)
    .transform((value) => (value === '' ? undefined : value))
    .optional(),
  tagId: z.uuid().optional(),
  linked: z
    .enum(['true', 'false'])
    .transform((value) => value === 'true')
    .optional(),
  limit: z.coerce.number().int().min(1).max(PERSONS_MAX_LIMIT).default(PERSONS_DEFAULT_LIMIT),
  cursor: z.uuid().optional(),
})

export const createPersonBodySchema = z.object({
  nickname: nicknameSchema,
  relationship: relationshipSchema.nullable().optional(),
  birthday: birthdaySchema.nullable().optional(),
  avatarPath: avatarPathSchema,
  tagIds: tagIdsSchema.optional(),
})

export const updatePersonBodySchema = z.object({
  nickname: nicknameSchema.nullable().optional(),
  relationship: relationshipSchema.nullable().optional(),
  birthday: birthdaySchema.nullable().optional(),
  avatarPath: avatarPathSchema,
  tagIds: tagIdsSchema.optional(),
})

export { avatarUploadBodySchema, avatarUploadSchema }
