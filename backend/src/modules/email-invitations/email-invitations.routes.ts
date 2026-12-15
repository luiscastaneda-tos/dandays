import { defineRoute, type RouteDefinition } from '../../shared/http/contract/define-route'
import type { EmailInvitationsController } from './email-invitations.controller'
import {
  sendEmailInvitationBodySchema,
  sendEmailInvitationResponseSchema,
} from './email-invitations.schemas'

export function createEmailInvitationsRoutes(
  controller: EmailInvitationsController,
): RouteDefinition[] {
  return [
    defineRoute({
      method: 'post',
      path: '/email-invitations',
      summary: 'Send a neutral email invitation to join Dandays',
      tags: ['email-invitations'],
      auth: true,
      account: true,
      request: { body: sendEmailInvitationBodySchema },
      response: {
        status: 201,
        description: 'Invitation processed neutrally without revealing account existence.',
        schema: sendEmailInvitationResponseSchema,
      },
      errors: ['EMAIL_INVITATION_LIMIT_REACHED', 'EMAIL_DELIVERY_FAILED'],
      handler: ({ auth, accountId, body }) => controller.send(auth.userId, accountId, body.email),
    }),
  ]
}
