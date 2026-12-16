import { defineRoute, type RouteDefinition } from '../../shared/http/contract/define-route'
import type { LinkRequestsController } from './link-requests.controller'
import {
  acceptLinkRequestBodySchema,
  acceptLinkRequestResponseSchema,
  createdPersonWithLinkSchema,
  createLinkForPersonBodySchema,
  createPersonAndLinkBodySchema,
  linkRequestDetailSchema,
  linkRequestParamsSchema,
  pendingLinkResultSchema,
  personLinkParamsSchema,
} from './link-requests.schemas'

export function createLinkRequestsRoutes(controller: LinkRequestsController): RouteDefinition[] {
  return [
    defineRoute({
      method: 'post',
      path: '/persons/link-requests',
      summary: 'Create a person and send a link request in one transaction',
      tags: ['link-requests'],
      auth: true,
      account: true,
      request: { body: createPersonAndLinkBodySchema },
      response: {
        status: 201,
        description: 'Person created with a pending link request.',
        schema: createdPersonWithLinkSchema,
      },
      errors: [
        'NOT_FOUND',
        'CANNOT_LINK_SELF',
        'USER_ALREADY_IN_PERSONS',
        'LINK_REQUEST_PENDING',
        'INCOMING_LINK_REQUEST_EXISTS',
        'LINK_REQUESTS_PAUSED',
        'LINK_REQUEST_LIMIT_REACHED',
      ],
      handler: ({ auth, accountId, body }) =>
        controller.createPersonAndLink(auth.userId, accountId, body),
    }),
    defineRoute({
      method: 'post',
      path: '/persons/:personId/link-request',
      summary: 'Send a link request for an existing unlinked person',
      tags: ['link-requests'],
      auth: true,
      account: true,
      request: { params: personLinkParamsSchema, body: createLinkForPersonBodySchema },
      response: {
        status: 201,
        description: 'Pending link request created.',
        schema: pendingLinkResultSchema,
      },
      errors: [
        'NOT_FOUND',
        'CANNOT_LINK_SELF',
        'PERSON_ALREADY_LINKED',
        'USER_ALREADY_IN_PERSONS',
        'LINK_REQUEST_PENDING',
        'INCOMING_LINK_REQUEST_EXISTS',
        'LINK_REQUESTS_PAUSED',
        'LINK_REQUEST_LIMIT_REACHED',
      ],
      handler: ({ auth, accountId, params, body }) =>
        controller.createForPerson(auth.userId, accountId, params.personId, body.userId),
    }),
    defineRoute({
      method: 'delete',
      path: '/persons/:personId/link-request',
      summary: 'Cancel a pending link request sent for a person',
      tags: ['link-requests'],
      auth: true,
      account: true,
      request: { params: personLinkParamsSchema },
      response: {
        status: 204,
        description: 'Pending link request canceled.',
      },
      errors: ['NOT_FOUND', 'LINK_REQUEST_NOT_PENDING'],
      handler: ({ accountId, params }) => controller.cancelForPerson(accountId, params.personId),
    }),
    defineRoute({
      method: 'get',
      path: '/link-requests/:id',
      summary: 'Get link request details and recipient suggestions',
      tags: ['link-requests'],
      auth: true,
      account: true,
      request: { params: linkRequestParamsSchema },
      response: {
        status: 200,
        description: 'Link request details for the accept dialog.',
        schema: linkRequestDetailSchema,
      },
      errors: ['NOT_FOUND'],
      handler: ({ auth, accountId, params }) =>
        controller.getDetail(auth.userId, accountId, params.id),
    }),
    defineRoute({
      method: 'post',
      path: '/link-requests/:id/accept',
      summary: 'Accept a pending link request',
      tags: ['link-requests'],
      auth: true,
      account: true,
      request: { params: linkRequestParamsSchema, body: acceptLinkRequestBodySchema },
      response: {
        status: 200,
        description: 'Link request accepted.',
        schema: acceptLinkRequestResponseSchema,
      },
      errors: [
        'NOT_FOUND',
        'LINK_REQUEST_NOT_PENDING',
        'PERSON_ALREADY_LINKED',
        'USER_ALREADY_IN_PERSONS',
      ],
      handler: ({ auth, accountId, params, body }) =>
        controller.accept(auth.userId, accountId, params.id, body),
    }),
    defineRoute({
      method: 'post',
      path: '/link-requests/:id/decline',
      summary: 'Decline a pending link request silently',
      tags: ['link-requests'],
      auth: true,
      request: { params: linkRequestParamsSchema },
      response: {
        status: 204,
        description: 'Link request declined.',
      },
      errors: ['NOT_FOUND', 'LINK_REQUEST_NOT_PENDING'],
      handler: ({ auth, params }) => controller.decline(auth.userId, params.id),
    }),
  ]
}
