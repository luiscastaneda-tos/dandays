import { defineRoute, type RouteDefinition } from '../../shared/http/contract/define-route'
import type { HealthController } from './health.controller'
import { healthStatusSchema } from './health.schemas'

export function createHealthRoutes(controller: HealthController): RouteDefinition[] {
  return [
    defineRoute({
      method: 'get',
      path: '/health',
      summary: 'Check that the API is running',
      tags: ['health'],
      auth: false,
      response: { status: 200, description: 'The API is running.', schema: healthStatusSchema },
      handler: controller.getHealth,
    }),
  ]
}
