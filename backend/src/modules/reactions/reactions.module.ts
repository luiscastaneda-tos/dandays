import type { PrismaClient } from '../../generated/prisma/client'
import type { AccessResolver } from '../../shared/access/access-resolver'
import type { RouteDefinition } from '../../shared/http/contract/define-route'
import type { NotificationsPublisher } from '../../shared/notifications/notifications-publisher'
import type { ViewerIdentityResolver } from '../../shared/persons/viewer-identity-resolver'
import type { FileStorage } from '../../shared/storage/file-storage'
import { ReactionsController } from './reactions.controller'
import { createReactionsRoutes } from './reactions.routes'
import { ReactionsService } from './reactions.service'
import { PrismaReactionsRepository } from './repositories/prisma-reactions.repository'

export interface ReactionsModuleDeps {
  readonly prisma: PrismaClient
  readonly accessResolver: AccessResolver
  readonly avatarsStorage: FileStorage
  readonly identityResolver: ViewerIdentityResolver
  readonly notifications: NotificationsPublisher
}

export interface ReactionsModule {
  readonly routes: readonly RouteDefinition[]
  readonly service: ReactionsService
}

export function createReactionsModule(deps: ReactionsModuleDeps): ReactionsModule {
  const repository = new PrismaReactionsRepository(deps.prisma)
  const service = new ReactionsService(
    repository,
    deps.accessResolver,
    deps.avatarsStorage,
    deps.identityResolver,
    deps.notifications,
  )
  const controller = new ReactionsController(service)
  return {
    routes: createReactionsRoutes(controller),
    service,
  }
}
