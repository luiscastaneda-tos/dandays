import type { PrismaClient } from '../../generated/prisma/client'
import type { AccessResolver } from '../../shared/access/access-resolver'
import type { RouteDefinition } from '../../shared/http/contract/define-route'
import type { ViewerIdentityResolver } from '../../shared/persons/viewer-identity-resolver'
import type { FileStorage } from '../../shared/storage/file-storage'
import { FoldersController } from './folders.controller'
import { createFoldersRoutes } from './folders.routes'
import { FoldersService } from './folders.service'
import { PrismaFoldersRepository } from './repositories/prisma-folders.repository'

export interface FoldersModuleDeps {
  readonly prisma: PrismaClient
  readonly accessResolver: AccessResolver
  readonly memoriesStorage: FileStorage
  readonly avatarsStorage: FileStorage
  readonly identityResolver: ViewerIdentityResolver
}

export interface FoldersModule {
  readonly routes: readonly RouteDefinition[]
  readonly service: FoldersService
}

export function createFoldersModule(deps: FoldersModuleDeps): FoldersModule {
  const repository = new PrismaFoldersRepository(deps.prisma)
  const service = new FoldersService(
    repository,
    deps.accessResolver,
    deps.memoriesStorage,
    deps.avatarsStorage,
    deps.identityResolver,
  )
  const controller = new FoldersController(service)
  return { routes: createFoldersRoutes(controller), service }
}
