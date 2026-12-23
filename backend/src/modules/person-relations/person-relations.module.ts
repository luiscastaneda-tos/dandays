import type { PrismaClient } from '../../generated/prisma/client'
import type { RouteDefinition } from '../../shared/http/contract/define-route'
import type { FileStorage } from '../../shared/storage/file-storage'
import { PersonRelationsController } from './person-relations.controller'
import { createPersonRelationsRoutes } from './person-relations.routes'
import { PersonRelationsService } from './person-relations.service'
import { PrismaPersonRelationsRepository } from './repositories/prisma-person-relations.repository'

export interface PersonRelationsModuleDeps {
  readonly prisma: PrismaClient
  readonly avatars: FileStorage
}

export interface PersonRelationsModule {
  readonly routes: readonly RouteDefinition[]
  readonly service: PersonRelationsService
}

export function createPersonRelationsModule(
  deps: PersonRelationsModuleDeps,
): PersonRelationsModule {
  const repository = new PrismaPersonRelationsRepository(deps.prisma)
  const service = new PersonRelationsService(repository, deps.avatars)
  const controller = new PersonRelationsController(service)
  return { routes: createPersonRelationsRoutes(controller), service }
}
