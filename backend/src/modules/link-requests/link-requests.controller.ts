import type {
  AcceptLinkRequestInput,
  CreatedPersonWithLink,
  LinkRequestDetail,
  LinkRequestsService,
  PendingLinkResult,
} from './link-requests.service'

export interface CreatePersonAndLinkBody {
  readonly userId: string
  readonly nickname?: string | null | undefined
  readonly relationship?: string | null | undefined
  readonly tagIds?: readonly string[] | undefined
}

export type AcceptLinkRequestBody =
  | { readonly mode: 'existing'; readonly personId: string }
  | {
      readonly mode: 'new'
      readonly nickname?: string | null | undefined
      readonly relationship?: string | null | undefined
    }
  | { readonly mode: 'already_linked' }

function mapAcceptInput(body: AcceptLinkRequestBody): AcceptLinkRequestInput {
  if (body.mode === 'existing') {
    return { mode: 'existing', personId: body.personId }
  }
  if (body.mode === 'new') {
    return {
      mode: 'new',
      nickname: body.nickname ?? null,
      relationship: body.relationship ?? null,
    }
  }
  return { mode: 'already_linked' }
}

export class LinkRequestsController {
  constructor(private readonly service: LinkRequestsService) {}

  createForPerson = (
    callerUserId: string,
    accountId: string,
    personId: string,
    userId: string,
  ): Promise<PendingLinkResult> =>
    this.service.createForPerson(callerUserId, accountId, personId, userId)

  createPersonAndLink = (
    callerUserId: string,
    accountId: string,
    body: CreatePersonAndLinkBody,
  ): Promise<CreatedPersonWithLink> =>
    this.service.createPersonAndLink(callerUserId, accountId, {
      userId: body.userId,
      nickname: body.nickname ?? null,
      relationship: body.relationship ?? null,
      tagIds: body.tagIds ?? [],
    })

  cancelForPerson = (accountId: string, personId: string): Promise<void> =>
    this.service.cancelForPerson(accountId, personId)

  getDetail = (
    callerUserId: string,
    accountId: string,
    linkRequestId: string,
  ): Promise<LinkRequestDetail> => this.service.getDetail(callerUserId, accountId, linkRequestId)

  accept = (
    callerUserId: string,
    accountId: string,
    linkRequestId: string,
    body: AcceptLinkRequestBody,
  ): Promise<{ readonly personId: string }> =>
    this.service.accept(callerUserId, accountId, linkRequestId, mapAcceptInput(body))

  decline = (callerUserId: string, linkRequestId: string): Promise<void> =>
    this.service.decline(callerUserId, linkRequestId)
}
