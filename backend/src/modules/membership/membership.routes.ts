import { defineRoute, type RouteDefinition } from '../../shared/http/contract/define-route'
import type { MembershipController } from './membership.controller'
import {
  createInvitationBodySchema,
  invitablePersonsSchema,
  invitationParamsSchema,
  memberParamsSchema,
  membershipCatalogSchema,
  membershipSummarySchema,
  sentInvitationSchema,
} from './membership.schemas'

export function createMembershipRoutes(
  controller: MembershipController,
): readonly RouteDefinition[] {
  return [
    defineRoute({
      method: 'get',
      path: '/membership',
      summary: 'Get current membership, storage usage, family members and invitations',
      tags: ['membership'],
      auth: true,
      account: true,
      response: {
        status: 200,
        description: 'Current membership state.',
        schema: membershipSummarySchema,
      },
      errors: ['NOT_FOUND'],
      handler: ({ auth, accountId }) => controller.getSummary(accountId, auth.userId),
    }),
    defineRoute({
      method: 'get',
      path: '/membership/catalog',
      summary: 'List active plans and storage add-ons catalog',
      tags: ['membership'],
      auth: true,
      response: {
        status: 200,
        description: 'Active plans and add-ons.',
        schema: membershipCatalogSchema,
      },
      handler: () => controller.getCatalog(),
    }),
    defineRoute({
      method: 'get',
      path: '/membership/invitable-persons',
      summary: 'List linked persons that can be invited to the family plan',
      tags: ['membership'],
      auth: true,
      account: true,
      response: {
        status: 200,
        description: 'Linked persons with invitation availability.',
        schema: invitablePersonsSchema,
      },
      errors: ['NOT_SUBSCRIPTION_OWNER', 'FEATURE_NOT_IN_PLAN'],
      handler: ({ auth, accountId }) => controller.listInvitablePersons(accountId, auth.userId),
    }),
    defineRoute({
      method: 'post',
      path: '/membership/invitations',
      summary: 'Invite a linked person to the family plan',
      tags: ['membership'],
      auth: true,
      account: true,
      request: { body: createInvitationBodySchema },
      response: {
        status: 201,
        description: 'Created pending family invitation.',
        schema: sentInvitationSchema,
      },
      errors: [
        'NOT_SUBSCRIPTION_OWNER',
        'FEATURE_NOT_IN_PLAN',
        'NOT_FOUND',
        'PERSON_NOT_LINKED',
        'ALREADY_IN_PLAN',
        'FAMILY_INVITATION_PENDING',
        'PLAN_LIMIT_REACHED',
      ],
      handler: ({ auth, accountId, body }) =>
        controller.createInvitation(accountId, auth.userId, body.personId),
    }),
    defineRoute({
      method: 'delete',
      path: '/membership/invitations/:invitationId',
      summary: 'Cancel a pending family invitation',
      tags: ['membership'],
      auth: true,
      account: true,
      request: { params: invitationParamsSchema },
      response: {
        status: 204,
        description: 'Invitation canceled.',
      },
      errors: ['NOT_SUBSCRIPTION_OWNER', 'NOT_FOUND', 'FAMILY_INVITATION_NOT_PENDING'],
      handler: ({ accountId, params }) =>
        controller.cancelInvitation(accountId, params.invitationId),
    }),
    defineRoute({
      method: 'post',
      path: '/membership/invitations/:invitationId/accept',
      summary: 'Accept a pending family invitation',
      tags: ['membership'],
      auth: true,
      account: true,
      request: { params: invitationParamsSchema },
      response: {
        status: 200,
        description: 'Updated membership state after joining the family plan.',
        schema: membershipSummarySchema,
      },
      errors: [
        'NOT_FOUND',
        'FAMILY_INVITATION_NOT_PENDING',
        'HAS_PAID_PLAN',
        'ALREADY_IN_ANOTHER_FAMILY',
        'PLAN_LIMIT_REACHED',
      ],
      handler: ({ auth, accountId, params }) =>
        controller.acceptInvitation(accountId, auth.userId, params.invitationId),
    }),
    defineRoute({
      method: 'post',
      path: '/membership/invitations/:invitationId/decline',
      summary: 'Decline a pending family invitation silently',
      tags: ['membership'],
      auth: true,
      request: { params: invitationParamsSchema },
      response: {
        status: 204,
        description: 'Invitation declined.',
      },
      errors: ['NOT_FOUND', 'FAMILY_INVITATION_NOT_PENDING'],
      handler: ({ auth, params }) => controller.declineInvitation(auth.userId, params.invitationId),
    }),
    defineRoute({
      method: 'delete',
      path: '/membership/members/:userId',
      summary: 'Remove a member from the family plan',
      tags: ['membership'],
      auth: true,
      account: true,
      request: { params: memberParamsSchema },
      response: {
        status: 204,
        description: 'Member removed and returned to the Free plan.',
      },
      errors: ['NOT_SUBSCRIPTION_OWNER', 'CANNOT_REMOVE_OWNER', 'NOT_FOUND'],
      handler: ({ auth, accountId, params }) =>
        controller.removeMember(accountId, auth.userId, params.userId),
    }),
    defineRoute({
      method: 'post',
      path: '/membership/leave',
      summary: 'Leave the current family plan and return to Free',
      tags: ['membership'],
      auth: true,
      account: true,
      response: {
        status: 204,
        description: 'Left family plan and returned to Free.',
      },
      errors: ['CANNOT_REMOVE_OWNER', 'NOT_FOUND'],
      handler: ({ auth, accountId }) => controller.leavePlan(accountId, auth.userId),
    }),
  ]
}
