import type { EmailInvitationCheck } from './email-invitations.service'

export interface RecordEmailInvitationParams {
  readonly fromUserId: string
  readonly fromAccountId: string
  readonly toEmailHash: string
}

export interface EmailInvitationsRepository {
  inspect(
    callerUserId: string,
    accountId: string,
    toEmailHash: string,
    since: Date,
  ): Promise<EmailInvitationCheck | null>
  record(params: RecordEmailInvitationParams): Promise<void>
}
