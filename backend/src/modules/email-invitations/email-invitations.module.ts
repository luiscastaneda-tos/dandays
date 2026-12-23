import type { PrismaClient } from '../../generated/prisma/client'
import type { EmailHasher } from '../../shared/crypto/email-hash'
import type { EmailSender } from '../../shared/email/email-sender'
import type { RouteDefinition } from '../../shared/http/contract/define-route'
import type { FileStorage } from '../../shared/storage/file-storage'
import { EmailInvitationsController } from './email-invitations.controller'
import { createEmailInvitationsRoutes } from './email-invitations.routes'
import { EmailInvitationsService } from './email-invitations.service'
import { PrismaEmailInvitationsRepository } from './repositories/prisma-email-invitations.repository'

export interface EmailInvitationsModuleDeps {
  readonly prisma: PrismaClient
  readonly emailHasher: EmailHasher
  readonly emailSender: EmailSender
  readonly appUrl: string
  readonly avatars: FileStorage
}

export interface EmailInvitationsModule {
  readonly routes: readonly RouteDefinition[]
  readonly service: EmailInvitationsService
}

export function createEmailInvitationsModule(
  deps: EmailInvitationsModuleDeps,
): EmailInvitationsModule {
  const repository = new PrismaEmailInvitationsRepository(deps.prisma)
  const service = new EmailInvitationsService(
    repository,
    deps.emailHasher,
    deps.emailSender,
    deps.appUrl,
    deps.avatars,
  )
  const controller = new EmailInvitationsController(service)
  return {
    routes: createEmailInvitationsRoutes(controller),
    service,
  }
}
