import { OpenAPIRegistry, OpenApiGeneratorV31 } from '@asteasolutions/zod-to-openapi'
import { ERROR_CODES } from '../../errors/error-catalog'
import type { RouteDefinition } from './define-route'
import { BEARER_SECURITY_SCHEME, ERROR_RESPONSE_SCHEMA } from './openapi-components'

export type OpenApiDocument = ReturnType<OpenApiGeneratorV31['generateDocument']>

export const API_TITLE = 'Dandays API'

export function buildOpenApiDocument(
  routes: readonly RouteDefinition[],
  basePath: string,
): OpenApiDocument {
  const registry = new OpenAPIRegistry()

  registry.registerComponent('schemas', ERROR_RESPONSE_SCHEMA, {
    type: 'object',
    required: ['error'],
    properties: {
      error: {
        type: 'object',
        required: ['code', 'message', 'requestId'],
        properties: {
          code: { type: 'string', enum: [...ERROR_CODES] },
          message: {
            type: 'string',
            description: 'What happened and what the user can do about it.',
          },
          details: { description: 'Extra data for some codes, such as the invalid fields.' },
          requestId: {
            type: 'string',
            description: 'Identifier to match this response with the server logs.',
          },
        },
      },
    },
  })

  registry.registerComponent('securitySchemes', BEARER_SECURITY_SCHEME, {
    type: 'http',
    scheme: 'bearer',
    bearerFormat: 'JWT',
    description: 'Supabase access token of the signed-in user.',
  })

  for (const route of routes) {
    registry.registerPath({ ...route.openApi, path: `${basePath}${route.openApi.path}` })
  }

  return new OpenApiGeneratorV31(registry.definitions).generateDocument({
    openapi: '3.1.0',
    info: { title: API_TITLE, version: '1' },
  })
}
