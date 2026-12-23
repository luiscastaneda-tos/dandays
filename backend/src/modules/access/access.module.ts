import type { PrismaClient } from '../../generated/prisma/client'
import type { AccessResolver } from '../../shared/access/access-resolver'
import type { RouteDefinition } from '../../shared/http/contract/define-route'
import type { NotificationsPublisher } from '../../shared/notifications/notifications-publisher'
import type { FileStorage } from '../../shared/storage/file-storage'
import { AccessController } from './access.controller'
import { createAccessRoutes } from './access.routes'
import { AccessService } from './access.service'
import { PrismaAccessRepository } from './repositories/prisma-access.repository'

export interface AccessModuleDeps {
  readonly prisma: PrismaClient
  readonly accessResolver: AccessResolver
  readonly avatarsStorage: FileStorage
  readonly notifications: NotificationsPublisher
  readonly appUrl?: string | undefined
}

export interface AccessModule {
  readonly routes: readonly RouteDefinition[]
  readonly service: AccessService
}

export function createAccessModule(deps: AccessModuleDeps): AccessModule {
  const repository = new PrismaAccessRepository(deps.prisma)
  const service = new AccessService(
    repository,
    deps.accessResolver,
    deps.avatarsStorage,
    deps.notifications,
    deps.appUrl,
  )
  const controller = new AccessController(service)
  return {
    routes: createAccessRoutes(controller),
    service,
  }
}
