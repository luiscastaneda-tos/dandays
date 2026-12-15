import type { PrismaClient } from '../../generated/prisma/client'
import type { AccessResolver } from '../../shared/access/access-resolver'
import type { RouteDefinition } from '../../shared/http/contract/define-route'
import type { NotificationsPublisher } from '../../shared/notifications/notifications-publisher'
import type { ViewerIdentityResolver } from '../../shared/persons/viewer-identity-resolver'
import type { FileStorage } from '../../shared/storage/file-storage'
import { NotificationsController } from './notifications.controller'
import { createNotificationsRoutes } from './notifications.routes'
import { NotificationsService } from './notifications.service'
import { PrismaNotificationsRepository } from './repositories/prisma-notifications.repository'

export interface NotificationsModuleDeps {
  readonly prisma: PrismaClient
  readonly avatars: FileStorage
  readonly accessResolver: AccessResolver
  readonly identityResolver: ViewerIdentityResolver
}

export interface NotificationsModule {
  readonly routes: readonly RouteDefinition[]
  readonly service: NotificationsService
  readonly publisher: NotificationsPublisher
}

export function createNotificationsModule(deps: NotificationsModuleDeps): NotificationsModule {
  const repository = new PrismaNotificationsRepository(deps.prisma)
  const service = new NotificationsService(
    repository,
    deps.avatars,
    deps.accessResolver,
    deps.identityResolver,
  )
  const controller = new NotificationsController(service)
  return {
    routes: createNotificationsRoutes(controller),
    service,
    publisher: service,
  }
}
