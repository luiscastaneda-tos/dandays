import type { PrismaClient } from '../../generated/prisma/client'
import type { AccessResolver } from '../../shared/access/access-resolver'
import type { RouteDefinition } from '../../shared/http/contract/define-route'
import type { NotificationsPublisher } from '../../shared/notifications/notifications-publisher'
import type { ViewerIdentityResolver } from '../../shared/persons/viewer-identity-resolver'
import type { FileStorage } from '../../shared/storage/file-storage'
import { MemoriesController } from './memories.controller'
import { createMemoriesRoutes } from './memories.routes'
import { MemoriesService } from './memories.service'
import { PrismaMemoriesRepository } from './repositories/prisma-memories.repository'

export interface MemoriesModuleDeps {
  readonly prisma: PrismaClient
  readonly accessResolver: AccessResolver
  readonly memoriesStorage: FileStorage
  readonly avatarsStorage: FileStorage
  readonly identityResolver: ViewerIdentityResolver
  readonly notifications?: NotificationsPublisher | undefined
}

export interface MemoriesModule {
  readonly routes: readonly RouteDefinition[]
  readonly service: MemoriesService
}

export function createMemoriesModule(deps: MemoriesModuleDeps): MemoriesModule {
  const repository = new PrismaMemoriesRepository(deps.prisma)
  const service = new MemoriesService(
    repository,
    deps.accessResolver,
    deps.memoriesStorage,
    deps.avatarsStorage,
    undefined,
    deps.identityResolver,
    undefined,
    deps.notifications,
  )
  const controller = new MemoriesController(service)
  return { routes: createMemoriesRoutes(controller), service }
}
