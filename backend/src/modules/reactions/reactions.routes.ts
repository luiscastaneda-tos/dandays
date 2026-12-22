import { defineRoute, type RouteDefinition } from '../../shared/http/contract/define-route'
import type { ReactionsController } from './reactions.controller'
import {
  likeStateResponseSchema,
  likesListResponseSchema,
  listLikesQuerySchema,
  mediaLikeParamsSchema,
  memoryLikeParamsSchema,
  setReactionBodySchema,
} from './reactions.schemas'

export function createReactionsRoutes(controller: ReactionsController): readonly RouteDefinition[] {
  return [
    defineRoute({
      method: 'put',
      path: '/memories/:memoryId/like',
      summary: 'React to a memory (idempotent)',
      tags: ['reactions'],
      auth: true,
      account: true,
      request: { params: memoryLikeParamsSchema, body: setReactionBodySchema },
      response: {
        status: 200,
        description: 'Updated reaction counts and state.',
        schema: likeStateResponseSchema,
      },
      errors: ['NOT_FOUND'],
      handler: ({ auth, params, body }) =>
        controller.likeMemory(auth.userId, params.memoryId, body?.kind ?? 'like'),
    }),
    defineRoute({
      method: 'delete',
      path: '/memories/:memoryId/like',
      summary: 'Remove reaction from a memory (idempotent)',
      tags: ['reactions'],
      auth: true,
      account: true,
      request: { params: memoryLikeParamsSchema },
      response: {
        status: 200,
        description: 'Updated reaction counts and state.',
        schema: likeStateResponseSchema,
      },
      errors: ['NOT_FOUND'],
      handler: ({ auth, params }) => controller.unlikeMemory(auth.userId, params.memoryId),
    }),
    defineRoute({
      method: 'put',
      path: '/media/:mediaId/like',
      summary: 'React to a media item (idempotent)',
      tags: ['reactions'],
      auth: true,
      account: true,
      request: { params: mediaLikeParamsSchema, body: setReactionBodySchema },
      response: {
        status: 200,
        description: 'Updated reaction counts and state.',
        schema: likeStateResponseSchema,
      },
      errors: ['NOT_FOUND'],
      handler: ({ auth, params, body }) =>
        controller.likeMedia(auth.userId, params.mediaId, body?.kind ?? 'like'),
    }),
    defineRoute({
      method: 'delete',
      path: '/media/:mediaId/like',
      summary: 'Remove reaction from a media item (idempotent)',
      tags: ['reactions'],
      auth: true,
      account: true,
      request: { params: mediaLikeParamsSchema },
      response: {
        status: 200,
        description: 'Updated reaction counts and state.',
        schema: likeStateResponseSchema,
      },
      errors: ['NOT_FOUND'],
      handler: ({ auth, params }) => controller.unlikeMedia(auth.userId, params.mediaId),
    }),
    defineRoute({
      method: 'get',
      path: '/memories/:memoryId/likes',
      summary: 'List users who reacted to a memory or media item',
      tags: ['reactions'],
      auth: true,
      account: true,
      request: { params: memoryLikeParamsSchema, query: listLikesQuerySchema },
      response: {
        status: 200,
        description: 'Paginated list of users who reacted.',
        schema: likesListResponseSchema,
      },
      errors: ['NOT_FOUND'],
      handler: ({ auth, accountId, params, query }) =>
        controller.listLikes(auth.userId, accountId, params.memoryId, query),
    }),
  ]
}
