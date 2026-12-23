import { z } from 'zod'

export const sendEmailInvitationBodySchema = z.object({
  email: z
    .string()
    .trim()
    .pipe(z.email('Write a valid email address.'))
    .meta({ description: 'Email address to invite to Dandays.', example: 'ana@correo.com' }),
  personId: z.uuid().optional().meta({
    description: 'Optional person in this account associated with the email invitation.',
  }),
})

export const sendEmailInvitationResponseSchema = z
  .object({
    sent: z.literal(true),
  })
  .meta({ description: 'Neutral confirmation response for email invitations.' })

export const emailInvitationParamsSchema = z.object({
  id: z.uuid(),
})

export const resendEmailInvitationBodySchema = z
  .object({
    email: z
      .string()
      .trim()
      .pipe(z.email('Write a valid email address.'))
      .optional()
      .meta({ description: 'Email address to confirm when resending.', example: 'ana@correo.com' }),
  })
  .default({})

export const listSentQuerySchema = z.object({
  cursor: z.uuid().optional(),
})

const sentPersonSchema = z.object({
  id: z.uuid(),
  nickname: z.string().nullable(),
})

export const sentLinkRequestItemSchema = z.object({
  id: z.uuid(),
  person: sentPersonSchema,
  toUser: z.object({
    userId: z.uuid(),
    displayName: z.string().meta({ example: 'Lupita Ruiz' }),
    username: z.string().meta({ example: 'lupitar' }),
    avatarUrl: z.url().nullable(),
  }),
  createdAt: z.iso.datetime(),
})

export const sentEmailInvitationItemSchema = z.object({
  id: z.uuid(),
  emailHint: z.string().nullable().meta({ example: 't•••@correo.com' }),
  person: sentPersonSchema.nullable(),
  createdAt: z.iso.datetime(),
  canResendAt: z.iso.datetime().nullable(),
  needsEmailToResend: z.boolean(),
})

export const sentListResponseSchema = z
  .object({
    linkRequests: z.array(sentLinkRequestItemSchema),
    emailInvitations: z.array(sentEmailInvitationItemSchema),
    nextCursor: z.uuid().nullable(),
  })
  .meta({ description: 'Pending link requests and active email invitations sent by this account.' })
