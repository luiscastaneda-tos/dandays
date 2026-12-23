import type {
  ActiveEmailInvitationRecord,
  EmailInvitationCheck,
  StoredSentData,
} from './email-invitations.service'

export interface RecordEmailInvitationParams {
  readonly fromUserId: string
  readonly fromAccountId: string
  readonly personId: string | null
  readonly toEmailHash: string
  readonly toEmailHint: string
}

export interface ResendEmailInvitationParams {
  readonly existingId: string
  readonly fromUserId: string
  readonly fromAccountId: string
  readonly personId: string | null
  readonly toEmailHash: string
  readonly toEmailHint: string
  readonly dismissedAt: Date
}

export interface ListSentParams {
  readonly limit: number
  readonly thirtyDaysAgo: Date
  readonly twentyFourHoursAgo: Date
  readonly cursor?: string | undefined
}

export interface EmailInvitationsRepository {
  inspect(
    callerUserId: string,
    accountId: string,
    toEmailHash: string,
    since: Date,
    personId?: string,
  ): Promise<EmailInvitationCheck | null>
  record(params: RecordEmailInvitationParams): Promise<void>
  listSent(accountId: string, params: ListSentParams): Promise<StoredSentData>
  findActiveById(
    accountId: string,
    invitationId: string,
  ): Promise<ActiveEmailInvitationRecord | null>
  resend(params: ResendEmailInvitationParams): Promise<void>
  dismiss(accountId: string, invitationId: string, dismissedAt: Date): Promise<boolean>
}
