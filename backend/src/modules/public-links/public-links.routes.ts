import { publicMemoryHeadersGuard } from '../../shared/http/public-headers'
import { defineRoute, type RouteDefinition } from '../../shared/http/contract/define-route'
import type { PublicLinksController } from './public-links.controller'
import {
  memoryPublicLinkParamsSchema,
  publicLinkResponseSchema,
  publicMemoryParamsSchema,
  publicMemoryQuerySchema,
  publicMemoryResponseSchema,
  upsertPublicLinkBodySchema,
} from './public-links.schemas'

export function createPublicLinksRoutes(controller: PublicLinksController): RouteDefinition[] {
  return [
    defineRoute({
      method: 'get',
      path: '/memories/:memoryId/public-link',
      summary: 'Get active public link for a memory',
      tags: ['Public Links'],
      auth: true,
      account: true,
      request: { params: memoryPublicLinkParamsSchema },
      response: {
        status: 200,
        description: 'Active public link or null.',
        schema: publicLinkResponseSchema,
      },
      errors: ['UNAUTHORIZED', 'FORBIDDEN', 'NOT_FOUND', 'VALIDATION_ERROR'],
      handler: ({ auth, params }) => controller.getForMemory(auth.userId, params.memoryId),
    }),
    defineRoute({
      method: 'put',
      path: '/memories/:memoryId/public-link',
      summary: 'Enable or update a memory public link',
      tags: ['Public Links'],
      auth: true,
      account: true,
      request: {
        params: memoryPublicLinkParamsSchema,
        body: upsertPublicLinkBodySchema,
      },
      response: {
        status: 200,
        description: 'Active public link.',
        schema: publicLinkResponseSchema,
      },
      errors: [
        'UNAUTHORIZED',
        'FORBIDDEN',
        'NOT_FOUND',
        'VALIDATION_ERROR',
        'PUBLIC_LINK_MODE_UNAVAILABLE',
      ],
      handler: ({ auth, params, body }) =>
        controller.upsertForMemory(auth.userId, params.memoryId, body.accessMode),
    }),
    defineRoute({
      method: 'post',
      path: '/memories/:memoryId/public-link/rotate',
      summary: 'Revoke current public link and generate a new token',
      tags: ['Public Links'],
      auth: true,
      account: true,
      request: { params: memoryPublicLinkParamsSchema },
      response: {
        status: 201,
        description: 'New active public link.',
        schema: publicLinkResponseSchema,
      },
      errors: ['UNAUTHORIZED', 'FORBIDDEN', 'NOT_FOUND', 'VALIDATION_ERROR'],
      handler: ({ auth, params }) => controller.rotateForMemory(auth.userId, params.memoryId),
    }),
    defineRoute({
      method: 'delete',
      path: '/memories/:memoryId/public-link',
      summary: 'Disable the active public link for a memory',
      tags: ['Public Links'],
      auth: true,
      account: true,
      request: { params: memoryPublicLinkParamsSchema },
      response: {
        status: 204,
        description: 'Public link disabled.',
      },
      errors: ['UNAUTHORIZED', 'FORBIDDEN', 'NOT_FOUND', 'VALIDATION_ERROR'],
      handler: ({ auth, params }) => controller.revokeForMemory(auth.userId, params.memoryId),
    }),
    defineRoute({
      method: 'get',
      path: '/public/memories/:token',
      summary: 'Read a publicly shared memory without authentication',
      tags: ['Public Links'],
      auth: false,
      guards: [publicMemoryHeadersGuard],
      request: {
        params: publicMemoryParamsSchema,
        query: publicMemoryQuerySchema,
      },
      response: {
        status: 200,
        description: 'Public memory details and signed media.',
        schema: publicMemoryResponseSchema,
      },
      errors: ['NOT_FOUND', 'RATE_LIMITED', 'VALIDATION_ERROR'],
      handler: ({ params, query }) =>
        controller.getPublicMemory({
          token: params.token,
          limit: query.limit,
          cursor: query.cursor,
        }),
    }),
  ]
}
