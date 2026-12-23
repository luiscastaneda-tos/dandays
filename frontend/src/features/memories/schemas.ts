import { z } from 'zod'
import { EMOTION_FAMILIES, MEMORY_EMOTIONS_MAX_COUNT, type EmotionSlug } from '@/lib/emotions'
import { memoriesCopy } from '@/features/memories/copy'
import type { MemorySort, SearchScope } from '@/features/memories/types'

const { validation } = memoriesCopy

const DATE_ONLY_PATTERN = /^\d{4}-\d{2}-\d{2}$/
const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

const ALL_EMOTION_SLUGS = EMOTION_FAMILIES.flatMap((family) =>
  family.items.map((item) => item.slug),
) as [EmotionSlug, ...EmotionSlug[]]

const memoryEmotionsSchema = z.array(z.enum(ALL_EMOTION_SLUGS)).max(MEMORY_EMOTIONS_MAX_COUNT)

const accessGrantInputSchema = z.union([
  z.object({ personId: z.string().regex(UUID_PATTERN) }),
  z.object({ tagId: z.string().regex(UUID_PATTERN) }),
])

const memoryViewModeSchema = z.enum(['only_me', 'inherit', 'contacts', 'selected'])
const memoryUploadModeSchema = z.enum(['only_me', 'inherit', 'contacts', 'selected'])

const memoryPrivacySchema = z.object({
  viewMode: memoryViewModeSchema,
  uploadMode: memoryUploadModeSchema,
  viewGrants: z.array(accessGrantInputSchema).max(100),
  uploadGrants: z.array(accessGrantInputSchema).max(100),
  public: z.boolean(),
})

export const folderNameSchema = z
  .string()
  .trim()
  .min(1, validation.folderNameRequired)
  .max(80, validation.folderNameTooLong)

export const createMemoryInputSchema = z.object({
  folderId: z
    .string()
    .min(1, validation.folderRequired)
    .regex(UUID_PATTERN, validation.folderMissing),
  title: z
    .string()
    .trim()
    .min(1, validation.memoryTitleRequired)
    .max(120, validation.memoryTitleTooLong),
  description: z
    .string()
    .trim()
    .max(5000, validation.memoryDescriptionTooLong)
    .transform((value) => (value === '' ? null : value)),
  happenedAt: z
    .string()
    .trim()
    .refine((value) => value === '' || DATE_ONLY_PATTERN.test(value), validation.memoryDateInvalid)
    .transform((value) => (value === '' ? null : value)),
  place: z
    .string()
    .trim()
    .max(200, validation.memoryPlaceTooLong)
    .transform((value) => (value === '' ? null : value)),
  emotions: memoryEmotionsSchema,
  mentionPersonIds: z.array(z.string().regex(UUID_PATTERN)),
  privacy: memoryPrivacySchema.optional(),
})

export const updateMemoryInputSchema = z.object({
  folderId: z
    .string()
    .min(1, validation.folderRequired)
    .regex(UUID_PATTERN, validation.folderMissing),
  title: z
    .string()
    .trim()
    .min(1, validation.memoryTitleRequired)
    .max(120, validation.memoryTitleTooLong),
  description: z
    .string()
    .trim()
    .max(5000, validation.memoryDescriptionTooLong)
    .transform((value) => (value === '' ? null : value)),
  happenedAt: z
    .string()
    .trim()
    .refine((value) => value === '' || DATE_ONLY_PATTERN.test(value), validation.memoryDateInvalid)
    .transform((value) => (value === '' ? null : value)),
  place: z
    .string()
    .trim()
    .max(200, validation.memoryPlaceTooLong)
    .transform((value) => (value === '' ? null : value)),
  emotions: memoryEmotionsSchema,
})

type RawSearchParams = Record<string, string | string[] | undefined>

function readFirst(value: string | string[] | undefined): string {
  if (Array.isArray(value)) {
    return value[0] ?? ''
  }
  return value ?? ''
}

export function readMemorySort(params: RawSearchParams): MemorySort {
  return readFirst(params.orden) === 'fecha' ? 'happened' : 'recent'
}

export function readPhotoParam(params: RawSearchParams): string | null {
  const raw = readFirst(params.foto).trim()
  return UUID_PATTERN.test(raw) ? raw : null
}

export function readMemoriesViewParams(params: RawSearchParams): {
  view: 'folders' | 'timeline'
  year?: number
  folderId?: string
} {
  const view = readFirst(params.vista) === 'tiempo' ? 'timeline' : 'folders'
  const rawYear = readFirst(params.anio).trim()
  const parsedYear = /^\d{4}$/.test(rawYear) ? Number(rawYear) : NaN
  const year = parsedYear >= 1900 && parsedYear <= 2100 ? parsedYear : undefined
  const rawFolder = readFirst(params.rama).trim()
  const folderId = UUID_PATTERN.test(rawFolder) ? rawFolder : undefined
  return {
    view,
    ...(year !== undefined ? { year } : {}),
    ...(folderId !== undefined ? { folderId } : {}),
  }
}

export function readMemoriesSearchParams(params: RawSearchParams): {
  query: string
  scope: SearchScope
} {
  const rawQuery = readFirst(params.q).trim()
  const query = rawQuery.length >= 2 ? rawQuery.slice(0, 80) : ''
  const rawScope = readFirst(params.en).trim()
  const scope: SearchScope =
    rawScope === 'mios' ? 'mine' : rawScope === 'compartidos' ? 'shared' : 'all'
  return { query, scope }
}

export function isUuid(value: string): boolean {
  return UUID_PATTERN.test(value)
}
