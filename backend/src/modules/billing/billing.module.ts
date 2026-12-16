import type { PrismaClient } from '../../generated/prisma/client'
import type { PaymentGateway } from '../../shared/billing/payment-gateway'
import type { RouteDefinition } from '../../shared/http/contract/define-route'
import type { NotificationsPublisher } from '../../shared/notifications/notifications-publisher'
import { BillingController } from './billing.controller'
import { createBillingRoutes } from './billing.routes'
import { BillingService } from './billing.service'
import { PrismaBillingRepository } from './repositories/prisma-billing.repository'

export interface BillingModuleDeps {
  readonly prisma: PrismaClient
  readonly gateway: PaymentGateway
  readonly appUrl: string
  readonly notifications: NotificationsPublisher
}

export interface BillingModule {
  readonly routes: readonly RouteDefinition[]
  readonly service: BillingService
}

export function createBillingModule(deps: BillingModuleDeps): BillingModule {
  const repository = new PrismaBillingRepository(deps.prisma)
  const service = new BillingService(repository, deps.gateway, deps.appUrl, deps.notifications)
  const controller = new BillingController(service)
  return {
    routes: createBillingRoutes(controller),
    service,
  }
}
