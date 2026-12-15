import { defineRoute, type RouteDefinition } from '../../shared/http/contract/define-route'
import type { AccessController } from './access.controller'
import {
  folderAccessParamsSchema,
  folderAccessResponseSchema,
  memoryAccessParamsSchema,
  memoryAccessResponseSchema,
  updateFolderAccessBodySchema,
  updateMemoryAccessBodySchema,
} from './access.schemas'

export function createAccessRoutes(controller: AccessController): readonly RouteDefinition[] {
  return [
    defineRoute({
      method: 'get',
      path: '/folders/:folderId/access',
      summary: 'Read direct and inherited access grants for a folder',
      tags: ['access'],
      auth: true,
      account: true,
      request: { params: folderAccessParamsSchema },
      response: {
        status: 200,
        description: 'Folder sharing settings and grants.',
        schema: folderAccessResponseSchema,
      },
      errors: ['NOT_FOUND', 'FORBIDDEN'],
      handler: ({ auth, params }) => controller.getFolderAccess(auth.userId, params.folderId),
    }),
    defineRoute({
      method: 'put',
      path: '/folders/:folderId/access',
      summary: 'Replace direct access grants and inheritance flag for a folder',
      tags: ['access'],
      auth: true,
      account: true,
      request: { params: folderAccessParamsSchema, body: updateFolderAccessBodySchema },
      response: {
        status: 200,
        description: 'Updated folder sharing settings.',
        schema: folderAccessResponseSchema,
      },
      errors: ['NOT_FOUND', 'FORBIDDEN'],
      handler: ({ auth, params, body }) =>
        controller.updateFolderAccess(auth.userId, params.folderId, body),
    }),
    defineRoute({
      method: 'get',
      path: '/memories/:memoryId/access',
      summary: 'Read direct and inherited access grants for a memory',
      tags: ['access'],
      auth: true,
      account: true,
      request: { params: memoryAccessParamsSchema },
      response: {
        status: 200,
        description: 'Memory sharing settings and grants.',
        schema: memoryAccessResponseSchema,
      },
      errors: ['NOT_FOUND', 'FORBIDDEN'],
      handler: ({ auth, params }) => controller.getMemoryAccess(auth.userId, params.memoryId),
    }),
    defineRoute({
      method: 'put',
      path: '/memories/:memoryId/access',
      summary: 'Replace direct access grants for a memory',
      tags: ['access'],
      auth: true,
      account: true,
      request: { params: memoryAccessParamsSchema, body: updateMemoryAccessBodySchema },
      response: {
        status: 200,
        description: 'Updated memory sharing settings.',
        schema: memoryAccessResponseSchema,
      },
      errors: ['NOT_FOUND', 'FORBIDDEN'],
      handler: ({ auth, params, body }) =>
        controller.updateMemoryAccess(auth.userId, params.memoryId, body),
    }),
  ]
}
