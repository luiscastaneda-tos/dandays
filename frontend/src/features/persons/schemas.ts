import { z } from 'zod'
import { createAvatarUploadSchema } from '@/lib/avatar-upload'
import { personsCopy } from '@/features/persons/copy'
import type {
  AccountFilter,
  PersonLifeStatus,
  PersonsFilters,
  TagItem,
} from '@/features/persons/types'

const { validation, toasts } = personsCopy

export const TAG_NAME_MAX_LENGTH = 30

export const personAvatarUploadMessages = {
  type: validation.avatarType,
  size: validation.avatarSize,
  invalid: validation.avatarInvalid,
  uploadFailed: toasts.uploadFailed,
} as const

const optionalTrimmedText = (maxLength: number, tooLongMessage: string) =>
  z
    .string()
    .trim()
    .max(maxLength, { error: tooLongMessage })
    .transform((value) => (value === '' ? null : value))

const isoDateSchema = z.iso.date({ error: validation.birthdayInvalid })

export const optionalBirthdaySchema = z
  .string()
  .trim()
  .refine((value) => value === '' || isoDateSchema.safeParse(value).success, {
    error: validation.birthdayInvalid,
  })
  .transform((value) => (value === '' ? null : value))

export const PERSON_LIFE_STATUSES = [
  'unknown',
  'alive',
  'deceased',
] as const satisfies readonly PersonLifeStatus[]

const lifeStatusSchema = z.enum(PERSON_LIFE_STATUSES)

const optionalPhoneSchema = z
  .string()
  .trim()
  .max(30, { error: validation.phoneInvalid })
  .refine((value) => value === '' || /^\+?[\d\s().-]{7,}$/.test(value), {
    error: validation.phoneInvalid,
  })
  .transform((value) => (value === '' ? null : value))

const optionalEmailSchema = z
  .string()
  .trim()
  .max(254, { error: validation.emailInvalid })
  .refine((value) => value === '' || z.email().safeParse(value).success, {
    error: validation.emailInvalid,
  })
  .transform((value) => (value === '' ? null : value))

export const createPersonInputSchema = z.object({
  nickname: z
    .string({ error: validation.nicknameRequired })
    .trim()
    .min(1, { error: validation.nicknameRequired })
    .max(50, { error: validation.nicknameTooLong }),
  relationship: optionalTrimmedText(50, validation.relationshipTooLong),
  birthday: optionalBirthdaySchema,
  lifeStatus: lifeStatusSchema,
  phone: optionalPhoneSchema,
  email: optionalEmailSchema,
  avatarPath: z.string().min(1).nullable(),
  tagIds: z.array(z.uuid()).max(20),
})

export const updatePersonInputSchema = z.object({
  nickname: optionalTrimmedText(50, validation.nicknameTooLong).optional(),
  relationship: optionalTrimmedText(50, validation.relationshipTooLong).optional(),
  birthday: optionalBirthdaySchema.optional(),
  lifeStatus: lifeStatusSchema.optional(),
  phone: optionalPhoneSchema.optional(),
  email: optionalEmailSchema.optional(),
  avatarPath: z.string().min(1).nullable().optional(),
  tagIds: z.array(z.uuid()).max(20).optional(),
})

export const tagNameSchema = z
  .string({ error: validation.tagRequired })
  .trim()
  .toLowerCase()
  .min(1, { error: validation.tagRequired })
  .max(TAG_NAME_MAX_LENGTH, { error: validation.tagTooLong })

export const personAvatarUploadSchema = createAvatarUploadSchema({
  type: validation.avatarType,
  size: validation.avatarSize,
  invalid: validation.avatarInvalid,
})

export function parseAccountFilter(value: string | undefined): AccountFilter {
  if (value === 'con-cuenta' || value === 'linked') {
    return 'linked'
  }
  if (value === 'sin-cuenta' || value === 'unlinked') {
    return 'unlinked'
  }
  return 'all'
}

export function accountFilterToQueryParam(filter: AccountFilter): string | null {
  if (filter === 'linked') {
    return 'con-cuenta'
  }
  if (filter === 'unlinked') {
    return 'sin-cuenta'
  }
  return null
}

export function accountFilterToApiParam(filter: AccountFilter): 'true' | 'false' | undefined {
  if (filter === 'linked') {
    return 'true'
  }
  if (filter === 'unlinked') {
    return 'false'
  }
  return undefined
}

type SearchParamsRecord = Record<string, string | string[] | undefined>

function readParam(params: SearchParamsRecord, key: string): string {
  const value = params[key]
  if (typeof value === 'string') {
    return value
  }
  return Array.isArray(value) ? (value[0] ?? '') : ''
}

export function readPersonsFilters(params: SearchParamsRecord): PersonsFilters {
  const accountRaw = readParam(params, 'cuenta')
  return {
    q: readParam(params, 'q'),
    tagId: readParam(params, 'tag'),
    account: parseAccountFilter(accountRaw === '' ? undefined : accountRaw),
  }
}

export function sortTags(tags: readonly TagItem[]): TagItem[] {
  return [...tags].sort((a, b) => a.name.localeCompare(b.name))
}
