import type { PrismaClient } from '../../generated/prisma/client'
import type { EmailHasher } from '../../shared/crypto/email-hash'
import type { PlanEntitlements } from '../../shared/entitlements/plan-entitlements'
import type { RouteDefinition } from '../../shared/http/contract/define-route'
import type { FileStorage } from '../../shared/storage/file-storage'
import { MeController } from './me.controller'
import { createMeRoutes } from './me.routes'
import { MeService } from './me.service'
import { PrismaMeRepository } from './repositories/prisma-me.repository'

export interface MeModuleDeps {
  readonly prisma: PrismaClient
  readonly avatars: FileStorage
  readonly plan: PlanEntitlements
  readonly emailHasher: EmailHasher
}

export interface MeModule {
  readonly routes: readonly RouteDefinition[]
  readonly service: MeService
}

export function createMeModule(deps: MeModuleDeps): MeModule {
  const repository = new PrismaMeRepository(deps.prisma)
  const service = new MeService(repository, deps.avatars, deps.plan, deps.emailHasher)
  const controller = new MeController(service)
  return { routes: createMeRoutes(controller), service }
}
