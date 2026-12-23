import { z } from 'zod'
import { MAX_GRANTS_PER_RESOURCE } from './access.service'

export const folderAccessParamsSchema = z.object({
  folderId: z.uuid(),
})

export const memoryAccessParamsSchema = z.object({
  memoryId: z.uuid(),
})

const grantTargetSchema = z.discriminatedUnion('type', [
  z.object({
    type: z.literal('person'),
    id: z.uuid(),
    displayName: z.string(),
    avatarUrl: z.url().nullable(),
    linked: z.boolean(),
  }),
  z.object({
    type: z.literal('tag'),
    id: z.uuid(),
    name: z.string(),
    personCount: z.number().int().nonnegative(),
    linkedCount: z.number().int().nonnegative(),
  }),
])

const directGrantSchema = z.object({
  target: grantTargetSchema,
  level: z.enum(['comment', 'contribute']),
})

const inheritedGrantSchema = z.object({
  fromFolder: z.object({ id: z.uuid(), name: z.string() }),
  target: grantTargetSchema,
  level: z.literal('comment'),
})

export const folderAccessResponseSchema = z.object({
  inheritsAccess: z.boolean(),
  parent: z.object({ id: z.uuid(), name: z.string() }).nullable(),
  direct: z.array(directGrantSchema),
  inherited: z.array(inheritedGrantSchema),
})

const memoryViewModeSchema = z.enum(['only_me', 'inherit', 'contacts', 'selected'])
const memoryUploadModeSchema = z.enum(['only_me', 'inherit', 'contacts', 'selected'])

const memoryPublicLinkSchema = z.object({
  id: z.uuid(),
  token: z.string(),
  url: z.url(),
  accessMode: z.enum(['view_only', 'contribute']),
  createdAt: z.iso.datetime(),
})

const inheritedPreviewPersonSchema = z.object({
  type: z.literal('person'),
  id: z.uuid(),
  displayName: z.string(),
  avatarUrl: z.url().nullable(),
  linked: z.boolean(),
})

const memoryGrantItemSchema = z.object({
  target: grantTargetSchema,
})

export const memoryAccessResponseSchema = z.object({
  viewMode: memoryViewModeSchema,
  uploadMode: memoryUploadModeSchema,
  public: z.object({
    active: z.boolean(),
    link: memoryPublicLinkSchema.nullable(),
  }),
  inherited: z.object({
    fromFolder: z.object({ id: z.uuid(), name: z.string() }),
    count: z.number().int().nonnegative(),
    preview: z.array(inheritedPreviewPersonSchema),
  }),
  viewGrants: z.array(memoryGrantItemSchema),
  uploadGrants: z.array(memoryGrantItemSchema),
  contactsCount: z.number().int().nonnegative(),
  effective: z.object({
    viewers: z.number().int().nonnegative(),
    uploaders: z.number().int().nonnegative(),
  }),
})

const folderGrantInputSchema = z.union([
  z.object({ personId: z.uuid() }).strict(),
  z.object({ tagId: z.uuid() }).strict(),
])

export const updateFolderAccessBodySchema = z.object({
  inheritsAccess: z.boolean(),
  grants: z.array(folderGrantInputSchema).max(MAX_GRANTS_PER_RESOURCE),
})

export const updateMemoryAccessBodySchema = z.object({
  viewMode: memoryViewModeSchema,
  uploadMode: memoryUploadModeSchema,
  viewGrants: z.array(folderGrantInputSchema).max(MAX_GRANTS_PER_RESOURCE),
  uploadGrants: z.array(folderGrantInputSchema).max(MAX_GRANTS_PER_RESOURCE),
  public: z.boolean(),
})
