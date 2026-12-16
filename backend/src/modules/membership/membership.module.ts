import type { PrismaClient } from '../../generated/prisma/client'
import type { PaymentGateway } from '../../shared/billing/payment-gateway'
import type { RouteDefinition } from '../../shared/http/contract/define-route'
import type { NotificationsPublisher } from '../../shared/notifications/notifications-publisher'
import type { ViewerIdentityResolver } from '../../shared/persons/viewer-identity-resolver'
import type { FileStorage } from '../../shared/storage/file-storage'
import { MembershipController } from './membership.controller'
import { createMembershipRoutes } from './membership.routes'
import { MembershipService } from './membership.service'
import { PrismaMembershipRepository } from './repositories/prisma-membership.repository'

export interface MembershipModuleDeps {
  readonly prisma: PrismaClient
  readonly avatarsStorage: FileStorage
  readonly identityResolver: ViewerIdentityResolver
  readonly notifications: NotificationsPublisher
  readonly gateway?: PaymentGateway
}

export interface MembershipModule {
  readonly routes: readonly RouteDefinition[]
  readonly service: MembershipService
}

export function createMembershipModule(deps: MembershipModuleDeps): MembershipModule {
  const repository = new PrismaMembershipRepository(deps.prisma)
  const service = new MembershipService(
    repository,
    deps.avatarsStorage,
    deps.identityResolver,
    deps.notifications,
    deps.gateway,
  )
  const controller = new MembershipController(service)
  return {
    routes: createMembershipRoutes(controller),
    service,
  }
}
