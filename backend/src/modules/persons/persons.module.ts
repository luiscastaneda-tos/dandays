import type { PrismaClient } from '../../generated/prisma/client'
import type { RouteDefinition } from '../../shared/http/contract/define-route'
import type { FileStorage } from '../../shared/storage/file-storage'
import { PersonsController } from './persons.controller'
import { createPersonsRoutes } from './persons.routes'
import { PersonsService } from './persons.service'
import { PrismaPersonsRepository } from './repositories/prisma-persons.repository'

export interface PersonsModuleDeps {
  readonly prisma: PrismaClient
  readonly avatars: FileStorage
}

export interface PersonsModule {
  readonly routes: readonly RouteDefinition[]
  readonly service: PersonsService
}

export function createPersonsModule(deps: PersonsModuleDeps): PersonsModule {
  const repository = new PrismaPersonsRepository(deps.prisma)
  const service = new PersonsService(repository, deps.avatars)
  const controller = new PersonsController(service)
  return { routes: createPersonsRoutes(controller), service }
}
