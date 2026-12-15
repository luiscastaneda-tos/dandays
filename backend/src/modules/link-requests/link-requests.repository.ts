import type {
  AcceptLinkRequestInput,
  AcceptLinkRequestOutcome,
  CancelLinkRequestOutcome,
  CreateLinkRequestOutcome,
  CreatePersonAndLinkOutcome,
  DeclineLinkRequestOutcome,
  StoredLinkRequestDetail,
} from './link-requests.service'

export interface CreateLinkForPersonParams {
  readonly callerUserId: string
  readonly accountId: string
  readonly personId: string
  readonly targetUserId: string
  readonly since: Date
  readonly dailyPairLimit: number
}

export interface CreatePersonAndLinkParams {
  readonly callerUserId: string
  readonly accountId: string
  readonly targetUserId: string
  readonly nickname: string | null
  readonly relationship: string | null
  readonly tagIds: readonly string[]
  readonly since: Date
  readonly dailyPairLimit: number
}

export interface LinkRequestsRepository {
  createForPerson(params: CreateLinkForPersonParams): Promise<CreateLinkRequestOutcome>
  createPersonAndLink(params: CreatePersonAndLinkParams): Promise<CreatePersonAndLinkOutcome>
  cancelForPerson(accountId: string, personId: string): Promise<CancelLinkRequestOutcome>
  findDetailForRecipient(
    callerUserId: string,
    accountId: string,
    linkRequestId: string,
  ): Promise<StoredLinkRequestDetail | null>
  accept(
    callerUserId: string,
    accountId: string,
    linkRequestId: string,
    input: AcceptLinkRequestInput,
  ): Promise<AcceptLinkRequestOutcome>
  decline(callerUserId: string, linkRequestId: string): Promise<DeclineLinkRequestOutcome>
}
