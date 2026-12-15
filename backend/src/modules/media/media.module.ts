import type { PrismaClient } from '../../generated/prisma/client'
import type { AccessResolver } from '../../shared/access/access-resolver'
import type { PlanEntitlements } from '../../shared/entitlements/plan-entitlements'
import type { RouteDefinition } from '../../shared/http/contract/define-route'
import type { NotificationsPublisher } from '../../shared/notifications/notifications-publisher'
import type { ViewerIdentityResolver } from '../../shared/persons/viewer-identity-resolver'
import type { FileStorage } from '../../shared/storage/file-storage'
import { MediaController } from './media.controller'
import { createMediaRoutes } from './media.routes'
import { MediaService } from './media.service'
import { PrismaMediaRepository } from './repositories/prisma-media.repository'

export interface MediaModuleDeps {
  readonly prisma: PrismaClient
  readonly accessResolver: AccessResolver
  readonly plan: PlanEntitlements
  readonly memoriesStorage: FileStorage
  readonly avatarsStorage: FileStorage
  readonly identityResolver: ViewerIdentityResolver
  readonly notifications: NotificationsPublisher
}

export interface MediaModule {
  readonly routes: readonly RouteDefinition[]
  readonly service: MediaService
}

export function createMediaModule(deps: MediaModuleDeps): MediaModule {
  const repository = new PrismaMediaRepository(deps.prisma)
  const service = new MediaService(
    repository,
    deps.accessResolver,
    deps.plan,
    deps.memoriesStorage,
    deps.avatarsStorage,
    deps.identityResolver,
    deps.notifications,
  )
  const controller = new MediaController(service)
  return { routes: createMediaRoutes(controller), service }
}
