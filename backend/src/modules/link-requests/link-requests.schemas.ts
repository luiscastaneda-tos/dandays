import { z } from 'zod'

const optionalTrimmedString = (max: number) =>
  z
    .string()
    .trim()
    .max(max, `Use at most ${String(max)} characters.`)
    .transform((value) => (value === '' ? null : value))
    .nullable()
    .optional()

export const personLinkParamsSchema = z.object({
  personId: z.uuid(),
})

export const linkRequestParamsSchema = z.object({
  id: z.uuid(),
})

export const createLinkForPersonBodySchema = z.object({
  userId: z.uuid(),
})

export const createPersonAndLinkBodySchema = z.object({
  userId: z.uuid(),
  nickname: optionalTrimmedString(50),
  relationship: optionalTrimmedString(50),
  tagIds: z.array(z.uuid()).max(20).optional(),
})

export const pendingLinkResultSchema = z.object({
  linkRequestId: z.uuid(),
  toUser: z.object({
    id: z.uuid(),
    username: z.string().meta({ example: 'ana.ruiz' }),
    displayName: z.string().meta({ example: 'Ana Ruiz' }),
  }),
  sentAt: z.iso.datetime(),
})

export const createdPersonWithLinkSchema = z.object({
  personId: z.uuid(),
  displayName: z.string().meta({ example: 'Ana Ruiz' }),
  pendingLink: pendingLinkResultSchema,
})

export const linkRequestDetailSchema = z.object({
  id: z.uuid(),
  status: z.enum(['pending', 'accepted', 'declined', 'canceled']),
  from: z.object({
    userId: z.uuid(),
    displayName: z.string().meta({ example: 'Diego Martínez' }),
    username: z.string().meta({ example: 'diegomtz' }),
    avatarUrl: z.url().nullable(),
  }),
  theirLabel: z.string().nullable().meta({ example: 'Hermana' }),
  alreadyLinkedPerson: z
    .object({
      personId: z.uuid(),
      displayName: z.string(),
    })
    .nullable(),
  suggestions: z.array(
    z.object({
      personId: z.uuid(),
      displayName: z.string(),
      relationship: z.string().nullable(),
      avatarUrl: z.url().nullable(),
      matchesName: z.boolean(),
    }),
  ),
})

export const acceptLinkRequestBodySchema = z.discriminatedUnion('mode', [
  z.object({
    mode: z.literal('existing'),
    personId: z.uuid(),
  }),
  z.object({
    mode: z.literal('new'),
    nickname: optionalTrimmedString(50),
    relationship: optionalTrimmedString(50),
  }),
  z.object({
    mode: z.literal('already_linked'),
  }),
])

export const acceptLinkRequestResponseSchema = z.object({
  personId: z.uuid(),
})
