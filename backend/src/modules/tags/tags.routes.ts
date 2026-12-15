import { defineRoute, type RouteDefinition } from '../../shared/http/contract/define-route'
import type { TagsController } from './tags.controller'
import { tagBodySchema, tagListSchema, tagParamsSchema, tagSchema } from './tags.schemas'

export function createTagsRoutes(controller: TagsController): RouteDefinition[] {
  return [
    defineRoute({
      method: 'get',
      path: '/tags',
      summary: 'List account tags',
      tags: ['tags'],
      auth: true,
      account: true,
      response: {
        status: 200,
        description: 'The tags in the active account.',
        schema: tagListSchema,
      },
      handler: ({ accountId }) => controller.list(accountId),
    }),
    defineRoute({
      method: 'post',
      path: '/tags',
      summary: 'Create a tag',
      description:
        'Tag names are trimmed and lowercased. Duplicate names within an account return TAG_ALREADY_EXISTS.',
      tags: ['tags'],
      auth: true,
      account: true,
      request: { body: tagBodySchema },
      response: { status: 201, description: 'The created tag.', schema: tagSchema },
      errors: ['TAG_ALREADY_EXISTS'],
      handler: ({ accountId, body }) => controller.create(accountId, body),
    }),
    defineRoute({
      method: 'patch',
      path: '/tags/:tagId',
      summary: 'Rename a tag',
      tags: ['tags'],
      auth: true,
      account: true,
      request: { params: tagParamsSchema, body: tagBodySchema },
      response: { status: 200, description: 'The renamed tag.', schema: tagSchema },
      errors: ['NOT_FOUND', 'TAG_ALREADY_EXISTS'],
      handler: ({ accountId, params, body }) => controller.rename(accountId, params.tagId, body),
    }),
    defineRoute({
      method: 'delete',
      path: '/tags/:tagId',
      summary: 'Delete a tag',
      tags: ['tags'],
      auth: true,
      account: true,
      request: { params: tagParamsSchema },
      response: { status: 204, description: 'The tag was deleted.' },
      errors: ['NOT_FOUND'],
      handler: ({ accountId, params }) => controller.remove(accountId, params.tagId),
    }),
  ]
}
