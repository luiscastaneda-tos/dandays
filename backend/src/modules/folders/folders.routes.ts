import { defineRoute, type RouteDefinition } from '../../shared/http/contract/define-route'
import type { FoldersController } from './folders.controller'
import {
  coverOptionsQuerySchema,
  coverOptionsResponseSchema,
  coverUploadUrlBodySchema,
  coverUploadUrlResponseSchema,
  createFolderBodySchema,
  folderDetailSchema,
  folderItemSchema,
  folderParamsSchema,
  foldersListResponseSchema,
  listFoldersQuerySchema,
  setCoverBodySchema,
  setCoverResponseSchema,
  updateFolderBodySchema,
} from './folders.schemas'

export function createFoldersRoutes(controller: FoldersController): RouteDefinition[] {
  return [
    defineRoute({
      method: 'get',
      path: '/folders',
      summary: 'List folders at root or inside a parent folder',
      tags: ['folders'],
      auth: true,
      account: true,
      request: { query: listFoldersQuerySchema },
      response: {
        status: 200,
        description: 'Folders at the requested level.',
        schema: foldersListResponseSchema,
      },
      errors: ['NOT_FOUND'],
      handler: ({ auth, accountId, query }) =>
        controller.list(auth.userId, accountId, query.parentId),
    }),
    defineRoute({
      method: 'get',
      path: '/folders/:folderId',
      summary: 'Get folder detail, breadcrumbs and viewer permissions',
      tags: ['folders'],
      auth: true,
      account: true,
      request: { params: folderParamsSchema },
      response: {
        status: 200,
        description: 'Folder detail.',
        schema: folderDetailSchema,
      },
      errors: ['NOT_FOUND'],
      handler: ({ auth, accountId, params }) =>
        controller.getById(auth.userId, accountId, params.folderId),
    }),
    defineRoute({
      method: 'post',
      path: '/folders',
      summary: 'Create a folder in the active account',
      tags: ['folders'],
      auth: true,
      account: true,
      request: { body: createFolderBodySchema },
      response: {
        status: 201,
        description: 'Created folder.',
        schema: folderItemSchema,
      },
      errors: ['NOT_FOUND', 'FOLDER_TOO_DEEP'],
      handler: ({ accountId, body }) => controller.create(accountId, body),
    }),
    defineRoute({
      method: 'patch',
      path: '/folders/:folderId',
      summary: 'Rename or move a folder',
      tags: ['folders'],
      auth: true,
      account: true,
      request: { params: folderParamsSchema, body: updateFolderBodySchema },
      response: {
        status: 200,
        description: 'Updated folder.',
        schema: folderItemSchema,
      },
      errors: ['NOT_FOUND', 'FORBIDDEN', 'INVALID_FOLDER_MOVE', 'FOLDER_TOO_DEEP'],
      handler: ({ auth, accountId, params, body }) =>
        controller.update(auth.userId, accountId, params.folderId, body),
    }),
    defineRoute({
      method: 'delete',
      path: '/folders/:folderId',
      summary: 'Delete an empty folder',
      tags: ['folders'],
      auth: true,
      account: true,
      request: { params: folderParamsSchema },
      response: {
        status: 204,
        description: 'Folder deleted.',
      },
      errors: ['NOT_FOUND', 'FORBIDDEN', 'FOLDER_NOT_EMPTY'],
      handler: ({ auth, accountId, params }) =>
        controller.remove(auth.userId, accountId, params.folderId),
    }),
    defineRoute({
      method: 'post',
      path: '/folders/:folderId/cover/upload-url',
      summary: 'Get a signed URL to upload a folder cover image',
      tags: ['folders'],
      auth: true,
      account: true,
      request: { params: folderParamsSchema, body: coverUploadUrlBodySchema },
      response: {
        status: 200,
        description: 'Signed URL and storage key for uploading a folder cover.',
        schema: coverUploadUrlResponseSchema,
      },
      errors: ['NOT_FOUND', 'FORBIDDEN', 'MEDIA_TYPE_NOT_ALLOWED', 'FILE_TOO_LARGE'],
      handler: ({ auth, accountId, params, body }) =>
        controller.createCoverUploadUrl(auth.userId, accountId, params.folderId, body),
    }),
    defineRoute({
      method: 'put',
      path: '/folders/:folderId/cover',
      summary: 'Set or clear the cover photo of a folder',
      tags: ['folders'],
      auth: true,
      account: true,
      request: { params: folderParamsSchema, body: setCoverBodySchema },
      response: {
        status: 200,
        description: 'Updated folder cover.',
        schema: setCoverResponseSchema,
      },
      errors: ['NOT_FOUND', 'FORBIDDEN', 'INVALID_COVER', 'MEDIA_NOT_UPLOADED'],
      handler: ({ auth, accountId, params, body }) =>
        controller.setCover(auth.userId, accountId, params.folderId, body),
    }),
    defineRoute({
      method: 'get',
      path: '/folders/:folderId/cover-options',
      summary: 'List photos eligible to be chosen as cover of a folder',
      tags: ['folders'],
      auth: true,
      account: true,
      request: { params: folderParamsSchema, query: coverOptionsQuerySchema },
      response: {
        status: 200,
        description: 'Paginated eligible cover photos.',
        schema: coverOptionsResponseSchema,
      },
      errors: ['NOT_FOUND', 'FORBIDDEN'],
      handler: ({ auth, params, query }) =>
        controller.listCoverOptions(auth.userId, params.folderId, query),
    }),
  ]
}
