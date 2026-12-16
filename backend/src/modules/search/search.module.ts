import type { PrismaClient } from '../../generated/prisma/client'
import type { RouteDefinition } from '../../shared/http/contract/define-route'
import type { ViewerIdentityResolver } from '../../shared/persons/viewer-identity-resolver'
import type { FileStorage } from '../../shared/storage/file-storage'
import { PrismaSearchRepository } from './repositories/prisma-search.repository'
import { SearchController } from './search.controller'
import { createSearchRoutes } from './search.routes'
import { SearchService } from './search.service'

export interface SearchModuleDeps {
  readonly prisma: PrismaClient
  readonly memoriesStorage: FileStorage
  readonly avatarsStorage: FileStorage
  readonly identityResolver: ViewerIdentityResolver
}

export interface SearchModule {
  readonly routes: readonly RouteDefinition[]
  readonly service: SearchService
}

export function createSearchModule(deps: SearchModuleDeps): SearchModule {
  const repository = new PrismaSearchRepository(deps.prisma)
  const service = new SearchService(
    repository,
    deps.memoriesStorage,
    deps.avatarsStorage,
    deps.identityResolver,
  )
  const controller = new SearchController(service)
  return { routes: createSearchRoutes(controller), service }
}
