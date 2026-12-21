import type { PrismaClient } from '../../generated/prisma/client'
import type { AccessResolver } from '../../shared/access/access-resolver'
import type { RouteDefinition } from '../../shared/http/contract/define-route'
import type { FileStorage } from '../../shared/storage/file-storage'
import { PublicLinksController } from './public-links.controller'
import { createPublicLinksRoutes } from './public-links.routes'
import { PublicLinksService } from './public-links.service'
import { PrismaPublicLinksRepository } from './repositories/prisma-public-links.repository'

export interface PublicLinksModuleDeps {
  readonly prisma: PrismaClient
  readonly accessResolver: AccessResolver
  readonly memoriesStorage: FileStorage
  readonly appUrl: string
  readonly mediaUrlTtlSeconds?: number
}

export interface PublicLinksModule {
  readonly service: PublicLinksService
  readonly routes: readonly RouteDefinition[]
}

export function createPublicLinksModule(deps: PublicLinksModuleDeps): PublicLinksModule {
  const repository = new PrismaPublicLinksRepository(deps.prisma)
  const service = new PublicLinksService(
    repository,
    deps.accessResolver,
    deps.memoriesStorage,
    deps.appUrl,
    undefined,
    deps.mediaUrlTtlSeconds,
  )
  const controller = new PublicLinksController(service)
  return {
    service,
    routes: createPublicLinksRoutes(controller),
  }
}
