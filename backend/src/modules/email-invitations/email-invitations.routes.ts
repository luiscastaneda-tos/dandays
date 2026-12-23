import { defineRoute, type RouteDefinition } from '../../shared/http/contract/define-route'
import type { EmailInvitationsController } from './email-invitations.controller'
import {
  emailInvitationParamsSchema,
  listSentQuerySchema,
  resendEmailInvitationBodySchema,
  sendEmailInvitationBodySchema,
  sendEmailInvitationResponseSchema,
  sentListResponseSchema,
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
      errors: ['NOT_FOUND', 'EMAIL_INVITATION_LIMIT_REACHED', 'EMAIL_DELIVERY_FAILED'],
      handler: ({ auth, accountId, body }) =>
        controller.send(auth.userId, accountId, body.email, body.personId),
    }),
    defineRoute({
      method: 'get',
      path: '/sent',
      summary: 'List pending link requests and active email invitations sent by this account',
      tags: ['email-invitations'],
      auth: true,
      account: true,
      request: { query: listSentQuerySchema },
      response: {
        status: 200,
        description: 'Pending link requests and paginated email invitations.',
        schema: sentListResponseSchema,
      },
      handler: ({ accountId, query }) => controller.listSent(accountId, query.cursor),
    }),
    defineRoute({
      method: 'post',
      path: '/email-invitations/:id/resend',
      summary: 'Resend a previously sent email invitation',
      tags: ['email-invitations'],
      auth: true,
      account: true,
      request: {
        params: emailInvitationParamsSchema,
        body: resendEmailInvitationBodySchema,
      },
      response: {
        status: 201,
        description: 'Invitation reprocessed neutrally without revealing account existence.',
        schema: sendEmailInvitationResponseSchema,
      },
      errors: [
        'NOT_FOUND',
        'VALIDATION_ERROR',
        'EMAIL_INVITATION_LIMIT_REACHED',
        'EMAIL_DELIVERY_FAILED',
      ],
      handler: ({ auth, accountId, params, body }) =>
        controller.resend(auth.userId, accountId, params.id, body.email),
    }),
    defineRoute({
      method: 'delete',
      path: '/email-invitations/:id',
      summary: 'Dismiss an email invitation from the sent list',
      tags: ['email-invitations'],
      auth: true,
      account: true,
      request: { params: emailInvitationParamsSchema },
      response: {
        status: 204,
        description: 'Email invitation dismissed.',
      },
      errors: ['NOT_FOUND'],
      handler: ({ accountId, params }) => controller.dismiss(accountId, params.id),
    }),
  ]
}
