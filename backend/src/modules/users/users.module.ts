import type { PrismaClient } from '../../generated/prisma/client'
import type { RouteDefinition } from '../../shared/http/contract/define-route'
import type { FileStorage } from '../../shared/storage/file-storage'
import { PrismaUsersRepository } from './repositories/prisma-users.repository'
import { UsersController } from './users.controller'
import { createUsersRoutes } from './users.routes'
import { UsersService } from './users.service'

export interface UsersModuleDeps {
  readonly prisma: PrismaClient
  readonly avatars: FileStorage
}

export interface UsersModule {
  readonly routes: readonly RouteDefinition[]
  readonly service: UsersService
}

export function createUsersModule(deps: UsersModuleDeps): UsersModule {
  const repository = new PrismaUsersRepository(deps.prisma)
  const service = new UsersService(repository, deps.avatars)
  const controller = new UsersController(service)
  return { routes: createUsersRoutes(controller), service }
}
