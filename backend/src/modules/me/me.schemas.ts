import { z } from 'zod'
import {
  avatarPathSchema,
  avatarUploadBodySchema,
  avatarUploadSchema,
} from '../../shared/storage/avatar.schemas'
import { usernameSchema } from '../../shared/validation/username'

const DISPLAY_NAME_MAX_LENGTH = 50

const displayNameSchema = z
  .string()
  .trim()
  .min(1, 'Write your name.')
  .max(DISPLAY_NAME_MAX_LENGTH, `Use at most ${String(DISPLAY_NAME_MAX_LENGTH)} characters.`)
  .meta({ description: 'Name shown to other people.', example: 'Ana Ruiz' })

const planSchema = z.object({
  key: z.string().meta({ example: 'free' }),
  name: z.string().meta({ example: 'Free' }),
})

export const meSchema = z
  .object({
    id: z.uuid(),
    username: z.string().meta({ example: 'ana.ruiz' }),
    displayName: z.string().meta({ example: 'Ana Ruiz' }),
    avatarUrl: z.url().nullable().meta({
      description: 'Short-lived signed URL of the avatar (6 hours), or null without avatar.',
    }),
    createdAt: z.iso.datetime().meta({ example: '2025-03-04T18:20:00.000Z' }),
    account: z.object({
      id: z.uuid(),
      name: z.string(),
      plan: planSchema,
      storage: z.object({
        usedBytes: z.number().int().nonnegative(),
        limitBytes: z.number().int().nonnegative(),
      }),
    }),
  })
  .meta({ description: 'The signed-in user, their personal account and its plan.' })

export const onboardingBodySchema = z.object({
  username: usernameSchema,
  displayName: displayNameSchema,
  avatarPath: avatarPathSchema,
})

export const updateMeBodySchema = z
  .object({
    displayName: displayNameSchema.optional(),
    username: usernameSchema.optional(),
    avatarPath: avatarPathSchema,
  })
  .refine(
    (body) =>
      body.displayName !== undefined ||
      body.username !== undefined ||
      body.avatarPath !== undefined,
    'Send at least one field to update.',
  )

export const usernameParamsSchema = z.object({ username: usernameSchema })

export const usernameAvailabilitySchema = z
  .object({
    available: z.boolean(),
    suggestions: z.array(z.string()),
  })
  .meta({
    description: 'Whether nobody uses this username yet, with up to 3 free suggestions when taken.',
  })

export const findableBySchema = z.enum(['name_or_username', 'username_only'])

export const linkRequestsPolicySchema = z.enum(['anyone', 'nobody'])

export const privacySchema = z
  .object({
    findableBy: findableBySchema,
    linkRequests: linkRequestsPolicySchema,
    showNetwork: z.boolean(),
    pendingIncomingRequests: z.number().int().nonnegative(),
  })
  .meta({ description: 'Privacy settings of the signed-in user.' })

export const updatePrivacyBodySchema = z
  .object({
    findableBy: findableBySchema.optional(),
    linkRequests: linkRequestsPolicySchema.optional(),
    showNetwork: z.boolean().optional(),
  })
  .refine(
    (body) =>
      body.findableBy !== undefined ||
      body.linkRequests !== undefined ||
      body.showNetwork !== undefined,
    'Send at least one field to update.',
  )

export { avatarUploadBodySchema, avatarUploadSchema }
