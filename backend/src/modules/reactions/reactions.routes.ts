import { defineRoute, type RouteDefinition } from '../../shared/http/contract/define-route'
import type { ReactionsController } from './reactions.controller'
import {
  likeStateResponseSchema,
  likesListResponseSchema,
  listLikesQuerySchema,
  mediaLikeParamsSchema,
  memoryLikeParamsSchema,
} from './reactions.schemas'

export function createReactionsRoutes(controller: ReactionsController): readonly RouteDefinition[] {
  return [
    defineRoute({
      method: 'put',
      path: '/memories/:memoryId/like',
      summary: 'Like a memory (idempotent)',
      tags: ['reactions'],
      auth: true,
      account: true,
      request: { params: memoryLikeParamsSchema },
      response: {
        status: 200,
        description: 'Updated like count and state.',
        schema: likeStateResponseSchema,
      },
      errors: ['NOT_FOUND'],
      handler: ({ auth, params }) => controller.likeMemory(auth.userId, params.memoryId),
    }),
    defineRoute({
      method: 'delete',
      path: '/memories/:memoryId/like',
      summary: 'Remove like from a memory (idempotent)',
      tags: ['reactions'],
      auth: true,
      account: true,
      request: { params: memoryLikeParamsSchema },
      response: {
        status: 200,
        description: 'Updated like count and state.',
        schema: likeStateResponseSchema,
      },
      errors: ['NOT_FOUND'],
      handler: ({ auth, params }) => controller.unlikeMemory(auth.userId, params.memoryId),
    }),
    defineRoute({
      method: 'put',
      path: '/media/:mediaId/like',
      summary: 'Like a media item (idempotent)',
      tags: ['reactions'],
      auth: true,
      account: true,
      request: { params: mediaLikeParamsSchema },
      response: {
        status: 200,
        description: 'Updated like count and state.',
        schema: likeStateResponseSchema,
      },
      errors: ['NOT_FOUND'],
      handler: ({ auth, params }) => controller.likeMedia(auth.userId, params.mediaId),
    }),
    defineRoute({
      method: 'delete',
      path: '/media/:mediaId/like',
      summary: 'Remove like from a media item (idempotent)',
      tags: ['reactions'],
      auth: true,
      account: true,
      request: { params: mediaLikeParamsSchema },
      response: {
        status: 200,
        description: 'Updated like count and state.',
        schema: likeStateResponseSchema,
      },
      errors: ['NOT_FOUND'],
      handler: ({ auth, params }) => controller.unlikeMedia(auth.userId, params.mediaId),
    }),
    defineRoute({
      method: 'get',
      path: '/memories/:memoryId/likes',
      summary: 'List users who liked a memory or media item',
      tags: ['reactions'],
      auth: true,
      account: true,
      request: { params: memoryLikeParamsSchema, query: listLikesQuerySchema },
      response: {
        status: 200,
        description: 'Paginated list of users who liked.',
        schema: likesListResponseSchema,
      },
      errors: ['NOT_FOUND'],
      handler: ({ auth, accountId, params, query }) =>
        controller.listLikes(auth.userId, accountId, params.memoryId, query),
    }),
  ]
}
