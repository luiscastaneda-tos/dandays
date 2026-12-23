import { defineRoute, type RouteDefinition } from '../../shared/http/contract/define-route'
import type { PersonRelationsController } from './person-relations.controller'
import {
  createPersonRelationBodySchema,
  personRelationItemParamsSchema,
  personRelationItemSchema,
  personRelationsListSchema,
  personRelationsParamsSchema,
  updatePersonRelationBodySchema,
} from './person-relations.schemas'

export function createPersonRelationsRoutes(
  controller: PersonRelationsController,
): RouteDefinition[] {
  return [
    defineRoute({
      method: 'get',
      path: '/persons/:personId/relations',
      summary: 'List private relations for a person',
      description:
        'Returns all relations involving the person in the active account, inverted to their perspective and ordered by relation group and name.',
      tags: ['persons'],
      auth: true,
      account: true,
      request: { params: personRelationsParamsSchema },
      response: {
        status: 200,
        description: 'Relations for the requested person.',
        schema: personRelationsListSchema,
      },
      errors: ['NOT_FOUND'],
      handler: ({ accountId, params }) => controller.list(accountId, params.personId),
    }),
    defineRoute({
      method: 'post',
      path: '/persons/:personId/relations',
      summary: 'Create a private relation between two persons',
      description:
        'Creates a private relation between two distinct persons owned by the active account. Sends no notifications.',
      tags: ['persons'],
      auth: true,
      account: true,
      request: { params: personRelationsParamsSchema, body: createPersonRelationBodySchema },
      response: {
        status: 201,
        description: 'The created relation from the requested person perspective.',
        schema: personRelationItemSchema,
      },
      errors: ['NOT_FOUND', 'PERSON_RELATION_EXISTS'],
      handler: ({ accountId, params, body }) => controller.create(accountId, params.personId, body),
    }),
    defineRoute({
      method: 'patch',
      path: '/persons/:personId/relations/:relationId',
      summary: 'Update a private relation between two persons',
      description:
        'Updates kind and/or grammatical forms interpreted from the requested person perspective.',
      tags: ['persons'],
      auth: true,
      account: true,
      request: { params: personRelationItemParamsSchema, body: updatePersonRelationBodySchema },
      response: {
        status: 200,
        description: 'The updated relation from the requested person perspective.',
        schema: personRelationItemSchema,
      },
      errors: ['NOT_FOUND'],
      handler: ({ accountId, params, body }) =>
        controller.update(accountId, params.personId, params.relationId, body),
    }),
    defineRoute({
      method: 'delete',
      path: '/persons/:personId/relations/:relationId',
      summary: 'Delete a private relation',
      description: 'Removes the relation without modifying either person or their memories.',
      tags: ['persons'],
      auth: true,
      account: true,
      request: { params: personRelationItemParamsSchema },
      response: {
        status: 204,
        description: 'The relation was deleted.',
      },
      errors: ['NOT_FOUND'],
      handler: ({ accountId, params }) =>
        controller.remove(accountId, params.personId, params.relationId),
    }),
  ]
}
