import { defineRoute, type RouteDefinition } from '../../shared/http/contract/define-route'
import type { SharedController } from './shared.controller'
import {
  sharedByOwnerQuerySchema,
  sharedByOwnerResponseSchema,
  sharedGroupsQuerySchema,
  sharedGroupsResponseSchema,
  sharedOwnerParamsSchema,
} from './shared.schemas'

export function createSharedRoutes(controller: SharedController): readonly RouteDefinition[] {
  return [
    defineRoute({
      method: 'get',
      path: '/shared',
      summary: 'List folders and memories shared with the signed-in user grouped by owner',
      tags: ['shared'],
      auth: true,
      account: true,
      request: { query: sharedGroupsQuerySchema },
      response: {
        status: 200,
        description: 'Groups of shared content ordered by latest activity.',
        schema: sharedGroupsResponseSchema,
      },
      handler: ({ auth, accountId, query }) => controller.listGroups(auth.userId, accountId, query),
    }),
    defineRoute({
      method: 'get',
      path: '/shared/:ownerUserId',
      summary: 'List all folders and memories shared by a specific owner',
      tags: ['shared'],
      auth: true,
      account: true,
      request: { params: sharedOwnerParamsSchema, query: sharedByOwnerQuerySchema },
      response: {
        status: 200,
        description: 'Paginated shared items from the requested owner.',
        schema: sharedByOwnerResponseSchema,
      },
      errors: ['NOT_FOUND'],
      handler: ({ auth, accountId, params, query }) =>
        controller.listByOwner(auth.userId, accountId, params.ownerUserId, query),
    }),
  ]
}
