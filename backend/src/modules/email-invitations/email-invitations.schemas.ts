import { z } from 'zod'

export const sendEmailInvitationBodySchema = z.object({
  email: z
    .string()
    .trim()
    .pipe(z.email('Write a valid email address.'))
    .meta({ description: 'Email address to invite to Dandays.', example: 'ana@correo.com' }),
})

export const sendEmailInvitationResponseSchema = z
  .object({
    sent: z.literal(true),
  })
  .meta({ description: 'Neutral confirmation response for email invitations.' })
