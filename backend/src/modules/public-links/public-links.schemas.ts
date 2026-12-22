import { z } from 'zod'
import { MEMORY_EMOTIONS } from '../../shared/memories/emotions'

export const PUBLIC_MEDIA_DEFAULT_LIMIT = 24
export const PUBLIC_MEDIA_MAX_LIMIT = 48
export const PUBLIC_LINK_TOKEN_REGEX = /^[A-Za-z0-9_-]{22}$/

export const memoryPublicLinkParamsSchema = z.object({
  memoryId: z.uuid(),
})

export const publicMemoryParamsSchema = z.object({
  token: z.string().min(1),
})

export const publicMemoryQuerySchema = z.object({
  cursor: z.uuid().optional(),
  limit: z.coerce
    .number()
    .int()
    .min(1)
    .max(PUBLIC_MEDIA_MAX_LIMIT)
    .default(PUBLIC_MEDIA_DEFAULT_LIMIT),
})

export const publicLinkAccessModeSchema = z.enum(['view_only', 'contribute'])

export const upsertPublicLinkBodySchema = z.object({
  accessMode: publicLinkAccessModeSchema.default('view_only'),
})

export const publicLinkItemSchema = z.object({
  id: z.uuid(),
  token: z.string().meta({ example: 'k7Qm2xPa9RfT4wLb8nZc3v' }),
  url: z.url().meta({ example: 'https://dandays.app/r/k7Qm2xPa9RfT4wLb8nZc3v' }),
  accessMode: publicLinkAccessModeSchema,
  createdAt: z.iso.datetime(),
})

export const publicLinkResponseSchema = z.object({
  link: publicLinkItemSchema.nullable(),
})

const publicMediaItemSchema = z.object({
  id: z.uuid(),
  kind: z.enum(['photo', 'video', 'audio']),
  url: z.url(),
  expiresAt: z.iso.datetime(),
})

export const publicMemoryResponseSchema = z.object({
  memory: z.object({
    title: z.string().meta({ example: 'Los 60 de mamá' }),
    happenedAt: z.string().nullable().meta({ example: '2025-12-14' }),
    place: z.string().nullable().meta({ example: 'Casa de la abuela, Toluca' }),
    emotions: z.array(z.enum(MEMORY_EMOTIONS)),
    description: z.string().nullable(),
    sharedBy: z.object({
      displayName: z.string().meta({ example: 'Ana Ruiz' }),
    }),
  }),
  media: z.object({
    items: z.array(publicMediaItemSchema),
    total: z.number().int().nonnegative(),
    nextCursor: z.uuid().nullable(),
  }),
})
