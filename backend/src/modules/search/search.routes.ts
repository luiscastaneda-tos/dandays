import { defineRoute, type RouteDefinition } from '../../shared/http/contract/define-route'
import type { SearchController } from './search.controller'
import { searchQuerySchema, searchResponseSchema } from './search.schemas'

export function createSearchRoutes(controller: SearchController): readonly RouteDefinition[] {
  return [
    defineRoute({
      method: 'get',
      path: '/search',
      summary: 'Search accessible folders and memories',
      description:
        'Searches own and/or shared folders and memories ignoring accents and letter case. Mentions are matched only on owned memories.',
      tags: ['search'],
      auth: true,
      account: true,
      request: { query: searchQuerySchema },
      response: {
        status: 200,
        description: 'Matched folders and paginated memories.',
        schema: searchResponseSchema,
      },
      handler: ({ auth, accountId, query }) =>
        controller.search(auth.userId, accountId, {
          query: query.q,
          scope: query.scope,
          limit: query.limit,
          cursor: query.cursor,
        }),
    }),
  ]
}
