import type { RouteDefinition } from '../../shared/http/contract/define-route'
import { HealthController } from './health.controller'
import { createHealthRoutes } from './health.routes'
import { HealthService } from './health.service'

export interface HealthModule {
  readonly routes: readonly RouteDefinition[]
  readonly service: HealthService
}

export function createHealthModule(): HealthModule {
  const service = new HealthService()
  const controller = new HealthController(service)
  return { routes: createHealthRoutes(controller), service }
}
