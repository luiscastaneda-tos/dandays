import type { PrismaClient } from '../../generated/prisma/client'
import type { AccessResolver } from '../../shared/access/access-resolver'
import type { RouteDefinition } from '../../shared/http/contract/define-route'
import type { NotificationsPublisher } from '../../shared/notifications/notifications-publisher'
import type { ViewerIdentityResolver } from '../../shared/persons/viewer-identity-resolver'
import type { FileStorage } from '../../shared/storage/file-storage'
import { CommentsController } from './comments.controller'
import { createCommentsRoutes } from './comments.routes'
import { CommentsService } from './comments.service'
import { PrismaCommentsRepository } from './repositories/prisma-comments.repository'

export interface CommentsModuleDeps {
  readonly prisma: PrismaClient
  readonly accessResolver: AccessResolver
  readonly avatarsStorage: FileStorage
  readonly memoriesStorage: FileStorage
  readonly identityResolver: ViewerIdentityResolver
  readonly notifications: NotificationsPublisher
}

export interface CommentsModule {
  readonly routes: readonly RouteDefinition[]
  readonly service: CommentsService
}

export function createCommentsModule(deps: CommentsModuleDeps): CommentsModule {
  const repository = new PrismaCommentsRepository(deps.prisma)
  const service = new CommentsService(
    repository,
    deps.accessResolver,
    deps.avatarsStorage,
    deps.memoriesStorage,
    deps.identityResolver,
    deps.notifications,
  )
  const controller = new CommentsController(service)
  return {
    routes: createCommentsRoutes(controller),
    service,
  }
}
