import { Router, type RequestHandler } from 'express'
import { requireAuth } from '../../auth/require-auth'
import type { RouteDefinition } from './define-route'

export interface ApiRouterDeps {
  readonly requireAccount: RequestHandler
}

export function createApiRouter(routes: readonly RouteDefinition[], deps: ApiRouterDeps): Router {
  const router = Router()
  const seen = new Set<string>()
  for (const route of routes) {
    const key = `${route.method.toUpperCase()} ${route.path}`
    if (seen.has(key)) {
      throw new Error(`Route ${key} is defined more than once. Keep one defineRoute per route.`)
    }
    seen.add(key)
    const handlers: RequestHandler[] = [
      ...(route.requiresAuth ? [requireAuth] : []),
      ...(route.requiresAccount ? [deps.requireAccount] : []),
      ...route.guards,
      route.handler,
    ]
    router[route.method](route.path, ...handlers)
  }
  return router
}
