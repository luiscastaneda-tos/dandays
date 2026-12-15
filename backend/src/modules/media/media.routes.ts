import { defineRoute, type RouteDefinition } from '../../shared/http/contract/define-route'
import type { MediaController } from './media.controller'
import {
  createUploadBatchBodySchema,
  listMediaQuerySchema,
  mediaGalleryItemSchema,
  mediaGalleryResponseSchema,
  mediaIdParamsSchema,
  mediaMemoryParamsSchema,
  signedMediaUploadResponseSchema,
} from './media.schemas'

export function createMediaRoutes(controller: MediaController): RouteDefinition[] {
  return [
    defineRoute({
      method: 'get',
      path: '/memories/:memoryId/media',
      summary: 'List ready media files of a memory',
      tags: ['media'],
      auth: true,
      account: true,
      request: { params: mediaMemoryParamsSchema, query: listMediaQuerySchema },
      response: {
        status: 200,
        description: 'Paginated media gallery.',
        schema: mediaGalleryResponseSchema,
      },
      errors: ['NOT_FOUND'],
      handler: ({ auth, accountId, params, query }) =>
        controller.listForMemory(auth.userId, accountId, params.memoryId, query),
    }),
    defineRoute({
      method: 'post',
      path: '/memories/:memoryId/media/uploads',
      summary: 'Reserve storage quota and get signed upload URLs for a batch of files',
      tags: ['media'],
      auth: true,
      account: true,
      request: { params: mediaMemoryParamsSchema, body: createUploadBatchBodySchema },
      response: {
        status: 201,
        description: 'Signed upload tickets for each file.',
        schema: signedMediaUploadResponseSchema,
      },
      errors: [
        'NOT_FOUND',
        'FORBIDDEN',
        'TOO_MANY_FILES',
        'MEDIA_TYPE_NOT_ALLOWED',
        'FILE_TOO_LARGE',
        'PLAN_LIMIT_REACHED',
      ],
      handler: ({ auth, params, body }) =>
        controller.createUploadBatch(auth.userId, params.memoryId, body.files),
    }),
    defineRoute({
      method: 'post',
      path: '/media/:mediaId/complete',
      summary: 'Confirm a file upload and mark it as ready',
      tags: ['media'],
      auth: true,
      account: true,
      request: { params: mediaIdParamsSchema },
      response: {
        status: 200,
        description: 'Completed media item.',
        schema: mediaGalleryItemSchema,
      },
      errors: [
        'NOT_FOUND',
        'FORBIDDEN',
        'MEDIA_NOT_UPLOADED',
        'FILE_TOO_LARGE',
        'PLAN_LIMIT_REACHED',
      ],
      handler: ({ auth, accountId, params }) =>
        controller.completeUpload(auth.userId, accountId, params.mediaId),
    }),
    defineRoute({
      method: 'delete',
      path: '/media/:mediaId',
      summary: 'Delete a media item or cancel a pending upload',
      tags: ['media'],
      auth: true,
      account: true,
      request: { params: mediaIdParamsSchema },
      response: {
        status: 204,
        description: 'Media deleted.',
      },
      errors: ['NOT_FOUND', 'FORBIDDEN'],
      handler: ({ auth, params }) => controller.remove(auth.userId, params.mediaId),
    }),
  ]
}
