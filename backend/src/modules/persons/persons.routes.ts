import { defineRoute, type RouteDefinition } from '../../shared/http/contract/define-route'
import type { PersonsController } from './persons.controller'
import {
  avatarUploadBodySchema,
  avatarUploadSchema,
  createPersonBodySchema,
  listPersonsQuerySchema,
  personParamsSchema,
  personSchema,
  personsListSchema,
  updatePersonBodySchema,
} from './persons.schemas'

export function createPersonsRoutes(controller: PersonsController): RouteDefinition[] {
  return [
    defineRoute({
      method: 'get',
      path: '/persons',
      summary: 'List persons in the active account',
      description:
        'Supports search by text, filtering by tag or link status, cursor pagination ordered newest first, and returns total/linked/unlinked summary counts.',
      tags: ['persons'],
      auth: true,
      account: true,
      request: { query: listPersonsQuerySchema },
      response: {
        status: 200,
        description: 'Matching persons and summary.',
        schema: personsListSchema,
      },
      handler: ({ accountId, query }) => controller.list(accountId, query),
    }),
    defineRoute({
      method: 'post',
      path: '/persons/avatar-upload',
      summary: 'Get a signed URL to upload a person avatar',
      description:
        'Upload the image from the browser with the returned URL and token, then send the path as avatarPath in POST or PATCH /persons. Max 5 MB; JPEG, PNG or WebP.',
      tags: ['persons'],
      auth: true,
      account: true,
      request: { body: avatarUploadBodySchema },
      response: {
        status: 200,
        description: 'Where to upload the person avatar.',
        schema: avatarUploadSchema,
      },
      handler: ({ accountId, body }) => controller.createAvatarUpload(accountId, body),
    }),
    defineRoute({
      method: 'get',
      path: '/persons/:personId',
      summary: 'Get a person profile',
      tags: ['persons'],
      auth: true,
      account: true,
      request: { params: personParamsSchema },
      response: { status: 200, description: 'The person profile.', schema: personSchema },
      errors: ['NOT_FOUND'],
      handler: ({ accountId, params }) => controller.getById(accountId, params.personId),
    }),
    defineRoute({
      method: 'post',
      path: '/persons',
      summary: 'Create a person',
      description: 'Creates an unlinked person record in the active account.',
      tags: ['persons'],
      auth: true,
      account: true,
      request: { body: createPersonBodySchema },
      response: { status: 201, description: 'The created person.', schema: personSchema },
      handler: ({ accountId, body }) => controller.create(accountId, body),
    }),
    defineRoute({
      method: 'patch',
      path: '/persons/:personId',
      summary: 'Update a person',
      description:
        'Omit a field to leave it unchanged, or send null to clear optional fields. Nickname can only be cleared when the person is linked to an account.',
      tags: ['persons'],
      auth: true,
      account: true,
      request: { params: personParamsSchema, body: updatePersonBodySchema },
      response: { status: 200, description: 'The updated person.', schema: personSchema },
      errors: ['NOT_FOUND'],
      handler: ({ accountId, params, body }) => controller.update(accountId, params.personId, body),
    }),
    defineRoute({
      method: 'delete',
      path: '/persons/:personId',
      summary: 'Delete a person',
      tags: ['persons'],
      auth: true,
      account: true,
      request: { params: personParamsSchema },
      response: { status: 204, description: 'The person was deleted.' },
      errors: ['NOT_FOUND'],
      handler: ({ accountId, params }) => controller.remove(accountId, params.personId),
    }),
  ]
}
