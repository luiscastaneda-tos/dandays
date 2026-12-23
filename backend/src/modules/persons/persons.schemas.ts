import { z } from 'zod'
import {
  avatarPathSchema,
  avatarUploadBodySchema,
  avatarUploadSchema,
} from '../../shared/storage/avatar.schemas'
import {
  PERSON_EMAIL_MAX_LENGTH,
  PERSON_FULL_NAME_MAX_LENGTH,
  PERSON_LIFE_STATUSES,
  PERSON_NICKNAME_MAX_LENGTH,
  PERSON_PHONE_MAX_LENGTH,
  PERSON_RELATIONSHIP_MAX_LENGTH,
  PERSON_TAGS_MAX_COUNT,
  PERSONS_DEFAULT_LIMIT,
  PERSONS_MAX_LIMIT,
} from './persons.service'
import {
  BIRTHDAYS_DEFAULT_DAYS,
  BIRTHDAYS_DEFAULT_LIMIT,
  BIRTHDAYS_MAX_DAYS,
  BIRTHDAYS_MAX_LIMIT,
} from './upcoming-birthdays'

const fullNameSchema = z
  .string()
  .trim()
  .max(
    PERSON_FULL_NAME_MAX_LENGTH,
    `Use at most ${String(PERSON_FULL_NAME_MAX_LENGTH)} characters.`,
  )
  .transform((value) => (value === '' ? null : value))
  .meta({ description: 'Optional full name.', example: 'Ana Sofía Ruiz' })

const nicknameSchema = z
  .string()
  .trim()
  .max(PERSON_NICKNAME_MAX_LENGTH, `Use at most ${String(PERSON_NICKNAME_MAX_LENGTH)} characters.`)
  .transform((value) => (value === '' ? null : value))
  .meta({ description: 'Optional nickname given by the account.', example: 'Ana de la prepa' })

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

const lifeStatusSchema = z.enum(PERSON_LIFE_STATUSES).meta({
  description: 'Whether the person is alive, deceased or not stated.',
  example: 'unknown',
})

const phoneSchema = z
  .string()
  .trim()
  .max(PERSON_PHONE_MAX_LENGTH, `Use at most ${String(PERSON_PHONE_MAX_LENGTH)} characters.`)
  .refine((value) => value === '' || /^\+?[\d\s().-]{7,}$/.test(value), {
    error: 'Use a valid phone or WhatsApp number.',
  })
  .transform((value) => (value === '' ? null : value))
  .meta({ description: 'Optional phone or WhatsApp number.', example: '+52 55 1234 5678' })

const emailSchema = z
  .string()
  .trim()
  .max(PERSON_EMAIL_MAX_LENGTH, `Use at most ${String(PERSON_EMAIL_MAX_LENGTH)} characters.`)
  .refine((value) => value === '' || z.email().safeParse(value).success, {
    error: 'Use a valid email address.',
  })
  .transform((value) => (value === '' ? null : value.toLowerCase()))
  .meta({ description: 'Optional contact email.', example: 'ana@correo.com' })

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
    fullName: z.string().nullable().meta({ example: 'Ana Sofía Ruiz' }),
    nickname: z.string().nullable().meta({ example: 'Ana de la prepa' }),
    relationship: z.string().nullable().meta({ example: 'Prima' }),
    birthday: z.iso.date().nullable().meta({ example: '1995-04-18' }),
    lifeStatus: lifeStatusSchema,
    phone: z.string().nullable().meta({ example: '+52 55 1234 5678' }),
    email: z.string().nullable().meta({ example: 'ana@correo.com' }),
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

export const upcomingBirthdaysQuerySchema = z.object({
  date: z.iso
    .date('Use YYYY-MM-DD format.')
    .meta({ description: "Today's date in the user's time zone.", example: '2026-12-15' }),
  days: z.coerce.number().int().min(1).max(BIRTHDAYS_MAX_DAYS).default(BIRTHDAYS_DEFAULT_DAYS),
  limit: z.coerce.number().int().min(1).max(BIRTHDAYS_MAX_LIMIT).default(BIRTHDAYS_DEFAULT_LIMIT),
})

export const upcomingBirthdaysSchema = z
  .object({
    items: z.array(
      z.object({
        person: personSchema,
        nextBirthday: z.iso.date().meta({ example: '2026-12-16' }),
        daysUntil: z.number().int().nonnegative().meta({ description: '0 means today.' }),
        turnsAge: z.number().int().positive(),
      }),
    ),
  })
  .meta({ description: 'Birthdays of persons in the active account, soonest first.' })

export const personsGraphQuerySchema = z.object({
  tagId: z.uuid().optional(),
})

export const personsGraphNodeSchema = z.object({
  personId: z.uuid(),
  displayName: z.string().meta({ example: 'Diego' }),
  relationship: z.string().nullable().meta({ example: 'Hermano' }),
  username: z.string().nullable().meta({ example: 'diegomtz' }),
  avatarUrl: z.url().nullable(),
  linked: z.boolean(),
})

export const personsGraphEdgeSchema = z.object({
  fromPersonId: z.uuid(),
  toPersonId: z.uuid(),
})

export const personsGraphSchema = z
  .object({
    me: z.object({
      displayName: z.string().meta({ example: 'Ana Ruiz' }),
      avatarUrl: z.url().nullable(),
    }),
    nodes: z.array(personsGraphNodeSchema),
    edges: z.array(personsGraphEdgeSchema),
    truncated: z.boolean(),
  })
  .meta({ description: 'One-layer network graph of persons in the active account.' })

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

export const createPersonBodySchema = z
  .object({
    fullName: fullNameSchema.nullable().optional(),
    nickname: nicknameSchema.nullable().optional(),
    relationship: relationshipSchema.nullable().optional(),
    birthday: birthdaySchema.nullable().optional(),
    lifeStatus: lifeStatusSchema.optional(),
    phone: phoneSchema.nullable().optional(),
    email: emailSchema.nullable().optional(),
    avatarPath: avatarPathSchema,
    tagIds: tagIdsSchema.optional(),
  })
  .refine((value) => (value.fullName ?? null) !== null || (value.nickname ?? null) !== null, {
    error: 'Write a full name or a nickname.',
    path: ['fullName'],
  })

export const updatePersonBodySchema = z.object({
  fullName: fullNameSchema.nullable().optional(),
  nickname: nicknameSchema.nullable().optional(),
  relationship: relationshipSchema.nullable().optional(),
  birthday: birthdaySchema.nullable().optional(),
  lifeStatus: lifeStatusSchema.optional(),
  phone: phoneSchema.nullable().optional(),
  email: emailSchema.nullable().optional(),
  avatarPath: avatarPathSchema,
  tagIds: tagIdsSchema.optional(),
})

export { avatarUploadBodySchema, avatarUploadSchema }
