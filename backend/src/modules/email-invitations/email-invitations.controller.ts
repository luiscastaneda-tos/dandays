import type { EmailInvitationsService, SentListResult } from './email-invitations.service'

export class EmailInvitationsController {
  constructor(private readonly service: EmailInvitationsService) {}

  send = (
    callerUserId: string,
    accountId: string,
    email: string,
    personId?: string,
  ): Promise<{ readonly sent: true }> => this.service.send(callerUserId, accountId, email, personId)

  listSent = (accountId: string, cursor?: string): Promise<SentListResult> =>
    this.service.listSent(accountId, cursor)

  resend = (
    callerUserId: string,
    accountId: string,
    invitationId: string,
    email?: string,
  ): Promise<{ readonly sent: true }> =>
    this.service.resend(callerUserId, accountId, invitationId, email)

  dismiss = (accountId: string, invitationId: string): Promise<void> =>
    this.service.dismiss(accountId, invitationId)
}
