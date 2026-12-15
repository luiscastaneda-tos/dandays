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

export const memoryAccessResponseSchema = z.object({
  parent: z.object({ id: z.uuid(), name: z.string() }),
  direct: z.array(directGrantSchema),
  inherited: z.array(inheritedGrantSchema),
})

const folderGrantInputSchema = z.union([
  z.object({ personId: z.uuid() }).strict(),
  z.object({ tagId: z.uuid() }).strict(),
])

export const updateFolderAccessBodySchema = z.object({
  inheritsAccess: z.boolean(),
  grants: z.array(folderGrantInputSchema).max(MAX_GRANTS_PER_RESOURCE),
})

const memoryGrantInputSchema = z.union([
  z
    .object({
      personId: z.uuid(),
      level: z.enum(['comment', 'contribute']),
    })
    .strict(),
  z
    .object({
      tagId: z.uuid(),
      level: z.literal('comment'),
    })
    .strict(),
])

export const updateMemoryAccessBodySchema = z.object({
  grants: z.array(memoryGrantInputSchema).max(MAX_GRANTS_PER_RESOURCE),
})
