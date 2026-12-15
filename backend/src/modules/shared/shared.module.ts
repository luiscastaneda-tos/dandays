import type { PrismaClient } from '../../generated/prisma/client'
import type { RouteDefinition } from '../../shared/http/contract/define-route'
import type { ViewerIdentityResolver } from '../../shared/persons/viewer-identity-resolver'
import type { FileStorage } from '../../shared/storage/file-storage'
import { PrismaSharedRepository } from './repositories/prisma-shared.repository'
import { SharedController } from './shared.controller'
import { createSharedRoutes } from './shared.routes'
import { SharedService } from './shared.service'

export interface SharedModuleDeps {
  readonly prisma: PrismaClient
  readonly memoriesStorage: FileStorage
  readonly avatarsStorage: FileStorage
  readonly identityResolver: ViewerIdentityResolver
}

export interface SharedModule {
  readonly routes: readonly RouteDefinition[]
  readonly service: SharedService
}

export function createSharedModule(deps: SharedModuleDeps): SharedModule {
  const repository = new PrismaSharedRepository(deps.prisma)
  const service = new SharedService(
    repository,
    deps.memoriesStorage,
    deps.avatarsStorage,
    deps.identityResolver,
  )
  const controller = new SharedController(service)
  return {
    routes: createSharedRoutes(controller),
    service,
  }
}
