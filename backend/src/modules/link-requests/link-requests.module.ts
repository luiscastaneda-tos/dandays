import type { PrismaClient } from '../../generated/prisma/client'
import type { RouteDefinition } from '../../shared/http/contract/define-route'
import type { FileStorage } from '../../shared/storage/file-storage'
import { LinkRequestsController } from './link-requests.controller'
import { createLinkRequestsRoutes } from './link-requests.routes'
import { LinkRequestsService } from './link-requests.service'
import { PrismaLinkRequestsRepository } from './repositories/prisma-link-requests.repository'

export interface LinkRequestsModuleDeps {
  readonly prisma: PrismaClient
  readonly avatars: FileStorage
}

export interface LinkRequestsModule {
  readonly routes: readonly RouteDefinition[]
  readonly service: LinkRequestsService
}

export function createLinkRequestsModule(deps: LinkRequestsModuleDeps): LinkRequestsModule {
  const repository = new PrismaLinkRequestsRepository(deps.prisma)
  const service = new LinkRequestsService(repository, deps.avatars)
  const controller = new LinkRequestsController(service)
  return {
    routes: createLinkRequestsRoutes(controller),
    service,
  }
}
