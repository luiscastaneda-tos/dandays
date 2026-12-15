import type { EmailInvitationsService } from './email-invitations.service'

export class EmailInvitationsController {
  constructor(private readonly service: EmailInvitationsService) {}

  send = (
    callerUserId: string,
    accountId: string,
    email: string,
  ): Promise<{ readonly sent: true }> => this.service.send(callerUserId, accountId, email)
}
