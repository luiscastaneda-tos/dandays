import type { PrismaClient } from '../../generated/prisma/client'
import type { RouteDefinition } from '../../shared/http/contract/define-route'
import { PrismaTagsRepository } from './repositories/prisma-tags.repository'
import { TagsController } from './tags.controller'
import { createTagsRoutes } from './tags.routes'
import { TagsService } from './tags.service'

export interface TagsModuleDeps {
  readonly prisma: PrismaClient
}

export interface TagsModule {
  readonly routes: readonly RouteDefinition[]
  readonly service: TagsService
}

export function createTagsModule(deps: TagsModuleDeps): TagsModule {
  const repository = new PrismaTagsRepository(deps.prisma)
  const service = new TagsService(repository)
  const controller = new TagsController(service)
  return { routes: createTagsRoutes(controller), service }
}
