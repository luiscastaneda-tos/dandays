import { defineRoute, type RouteDefinition } from '../../shared/http/contract/define-route'
import type { UsersController } from './users.controller'
import { userSearchQuerySchema, userSearchResponseSchema } from './users.schemas'

export function createUsersRoutes(controller: UsersController): RouteDefinition[] {
  return [
    defineRoute({
      method: 'get',
      path: '/users/search',
      summary: 'Search Dandays users',
      description:
        'Searches users by username prefix (from 2 characters) and display name (from 3 characters), excluding the signed-in user.',
      tags: ['users'],
      auth: true,
      account: true,
      request: { query: userSearchQuerySchema },
      response: {
        status: 200,
        description: 'Matching users.',
        schema: userSearchResponseSchema,
      },
      handler: ({ auth, accountId, query }) => controller.search(auth.userId, accountId, query),
    }),
  ]
}
