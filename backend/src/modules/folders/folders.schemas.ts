import { z } from 'zod'
import {
  COVER_OPTIONS_DEFAULT_LIMIT,
  COVER_OPTIONS_MAX_LIMIT,
  FOLDER_NAME_MAX_LENGTH,
} from './folders.service'

const folderNameSchema = z
  .string()
  .trim()
  .min(1, 'Write a folder name.')
  .max(FOLDER_NAME_MAX_LENGTH, `Use at most ${String(FOLDER_NAME_MAX_LENGTH)} characters.`)
  .meta({ description: 'Folder name.', example: 'Familia' })

export const folderParamsSchema = z.object({
  folderId: z.uuid(),
})

export const listFoldersQuerySchema = z.object({
  parentId: z.uuid().optional(),
})

export const createFolderBodySchema = z.object({
  name: folderNameSchema,
  parentId: z.uuid().nullable().optional(),
})

export const updateFolderBodySchema = z
  .object({
    name: folderNameSchema.optional(),
    parentId: z.uuid().nullable().optional(),
  })
  .refine((data) => data.name !== undefined || data.parentId !== undefined, {
    error: 'Send at least one field to update.',
  })

export const setCoverBodySchema = z.object({
  mediaId: z.uuid().nullable().optional(),
  storageKey: z.string().trim().min(1).nullable().optional(),
})

export const coverUploadUrlBodySchema = z.object({
  contentType: z.string().trim().min(1),
  sizeBytes: z.number().int().positive(),
})

export const coverUploadUrlResponseSchema = z.object({
  uploadUrl: z.url(),
  storageKey: z.string(),
  expiresIn: z.number().int().positive(),
})

export const coverOptionsQuerySchema = z.object({
  cursor: z.uuid().optional(),
  limit: z.coerce
    .number()
    .int()
    .min(1)
    .max(COVER_OPTIONS_MAX_LIMIT)
    .default(COVER_OPTIONS_DEFAULT_LIMIT),
})

export const coverMediaSchema = z.object({
  mediaId: z.uuid().nullable(),
  url: z.url().nullable(),
  isAuto: z.boolean(),
})

export const accessPreviewPersonSchema = z.object({
  displayName: z.string(),
  avatarUrl: z.url().nullable(),
})

export const folderAccessSummarySchema = z.object({
  mode: z.enum(['private', 'shared', 'inherited']),
  inheritsAccess: z.boolean(),
  peopleCount: z.number().int().nonnegative(),
  preview: z.array(accessPreviewPersonSchema),
})

export const folderItemSchema = z.object({
  id: z.uuid(),
  name: z.string(),
  parentId: z.uuid().nullable(),
  memoryCount: z.number().int().nonnegative(),
  folderCount: z.number().int().nonnegative(),
  cover: coverMediaSchema.nullable(),
  access: folderAccessSummarySchema.nullable(),
  updatedAt: z.iso.datetime(),
})

export const foldersListResponseSchema = z.object({
  items: z.array(folderItemSchema),
})

export const folderDetailSchema = z.object({
  id: z.uuid(),
  name: z.string(),
  parentId: z.uuid().nullable(),
  breadcrumbs: z.array(z.object({ id: z.uuid(), name: z.string() })),
  owner: z.object({ userId: z.uuid(), displayName: z.string() }).nullable(),
  memoryCount: z.number().int().nonnegative(),
  folderCount: z.number().int().nonnegative(),
  cover: coverMediaSchema.nullable(),
  access: folderAccessSummarySchema.nullable(),
  viewer: z.object({
    role: z.enum(['owner', 'contribute', 'comment']),
    canEdit: z.boolean(),
    canShare: z.boolean(),
  }),
  createdAt: z.iso.datetime(),
})

export const setCoverResponseSchema = z.object({
  cover: coverMediaSchema.nullable(),
})

export const coverOptionsResponseSchema = z.object({
  items: z.array(
    z.object({
      mediaId: z.uuid(),
      memoryId: z.uuid(),
      memoryTitle: z.string(),
      url: z.url().nullable(),
      createdAt: z.iso.datetime(),
    }),
  ),
  nextCursor: z.uuid().nullable(),
})
