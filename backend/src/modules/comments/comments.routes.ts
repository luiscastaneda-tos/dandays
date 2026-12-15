import { defineRoute, type RouteDefinition } from '../../shared/http/contract/define-route'
import type { CommentsController } from './comments.controller'
import {
  commentIdParamsSchema,
  commentItemSchema,
  commentsListResponseSchema,
  createCommentBodySchema,
  listCommentsQuerySchema,
  memoryCommentsParamsSchema,
} from './comments.schemas'

export function createCommentsRoutes(controller: CommentsController): readonly RouteDefinition[] {
  return [
    defineRoute({
      method: 'get',
      path: '/memories/:memoryId/comments',
      summary: 'List comments of a memory or a specific media item',
      tags: ['comments'],
      auth: true,
      account: true,
      request: { params: memoryCommentsParamsSchema, query: listCommentsQuerySchema },
      response: {
        status: 200,
        description: 'Paginated comments ordered chronologically.',
        schema: commentsListResponseSchema,
      },
      errors: ['NOT_FOUND'],
      handler: ({ auth, accountId, params, query }) =>
        controller.list(auth.userId, accountId, params.memoryId, query),
    }),
    defineRoute({
      method: 'post',
      path: '/memories/:memoryId/comments',
      summary: 'Add a comment to a memory or photo',
      tags: ['comments'],
      auth: true,
      account: true,
      request: { params: memoryCommentsParamsSchema, body: createCommentBodySchema },
      response: {
        status: 201,
        description: 'The created comment.',
        schema: commentItemSchema,
      },
      errors: ['NOT_FOUND'],
      handler: ({ auth, accountId, params, body }) =>
        controller.create(auth.userId, accountId, params.memoryId, body),
    }),
    defineRoute({
      method: 'delete',
      path: '/comments/:commentId',
      summary: 'Delete a comment (author or memory owner)',
      tags: ['comments'],
      auth: true,
      account: true,
      request: { params: commentIdParamsSchema },
      response: {
        status: 204,
        description: 'Comment deleted.',
      },
      errors: ['NOT_FOUND', 'FORBIDDEN'],
      handler: ({ auth, params }) => controller.remove(auth.userId, params.commentId),
    }),
  ]
}
