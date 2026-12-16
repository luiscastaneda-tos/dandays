import { AppError } from '../../shared/errors/app-error'
import { computeTheirLabel } from '../../shared/persons/link-label'
import { AVATAR_READ_URL_TTL_SECONDS } from '../../shared/storage/avatar'
import type { FileStorage } from '../../shared/storage/file-storage'
import type { LinkRequestsRepository } from './link-requests.repository'

export const LINK_REQUEST_DAILY_PAIR_LIMIT = 3
export const LINK_REQUEST_WINDOW_MS = 24 * 60 * 60 * 1000
export const LINK_REQUEST_SUGGESTIONS_LIMIT = 20

export type LinkRequestStatusValue = 'pending' | 'accepted' | 'declined' | 'canceled'

export interface LinkRequestTargetUser {
  readonly id: string
  readonly username: string
  readonly displayName: string
}

export interface PendingLinkResult {
  readonly linkRequestId: string
  readonly toUser: LinkRequestTargetUser
  readonly sentAt: string
}

export interface CreatePersonAndLinkInput {
  readonly userId: string
  readonly nickname: string | null
  readonly relationship: string | null
  readonly tagIds: readonly string[]
}

export interface CreatedPersonWithLink {
  readonly personId: string
  readonly displayName: string
  readonly pendingLink: PendingLinkResult
}

export type CreateLinkRequestOutcome =
  | { readonly status: 'created'; readonly pendingLink: PendingLinkResult }
  | { readonly status: 'person_not_found' }
  | { readonly status: 'target_user_not_found' }
  | { readonly status: 'person_already_linked' }
  | { readonly status: 'user_already_in_persons' }
  | { readonly status: 'link_request_pending' }
  | { readonly status: 'incoming_exists'; readonly linkRequestId: string }
  | { readonly status: 'requests_paused' }
  | { readonly status: 'daily_limit_reached' }

export type CreatePersonAndLinkOutcome =
  | { readonly status: 'created'; readonly result: CreatedPersonWithLink }
  | { readonly status: 'target_user_not_found' }
  | { readonly status: 'invalid_tags' }
  | { readonly status: 'user_already_in_persons' }
  | { readonly status: 'link_request_pending' }
  | { readonly status: 'incoming_exists'; readonly linkRequestId: string }
  | { readonly status: 'requests_paused' }
  | { readonly status: 'daily_limit_reached' }

export type CancelLinkRequestOutcome =
  | { readonly status: 'canceled' }
  | { readonly status: 'person_not_found' }
  | { readonly status: 'not_pending' }

export interface StoredLinkRequestDetail {
  readonly id: string
  readonly status: LinkRequestStatusValue
  readonly from: {
    readonly userId: string
    readonly displayName: string
    readonly username: string
    readonly avatarPath: string | null
  }
  readonly senderPerson: {
    readonly relationship: string | null
    readonly nickname: string | null
  }
  readonly recipientDisplayName: string | null
  readonly alreadyLinkedPerson: {
    readonly personId: string
    readonly displayName: string
  } | null
  readonly unlinkedCandidates: readonly {
    readonly personId: string
    readonly displayName: string
    readonly relationship: string | null
    readonly avatarPath: string | null
  }[]
}

export interface LinkRequestSuggestion {
  readonly personId: string
  readonly displayName: string
  readonly relationship: string | null
  readonly avatarUrl: string | null
  readonly matchesName: boolean
}

export interface LinkRequestDetail {
  readonly id: string
  readonly status: LinkRequestStatusValue
  readonly from: {
    readonly userId: string
    readonly displayName: string
    readonly username: string
    readonly avatarUrl: string | null
  }
  readonly theirLabel: string | null
  readonly alreadyLinkedPerson: {
    readonly personId: string
    readonly displayName: string
  } | null
  readonly suggestions: readonly LinkRequestSuggestion[]
}

export type AcceptLinkRequestInput =
  | { readonly mode: 'existing'; readonly personId: string }
  | {
      readonly mode: 'new'
      readonly nickname: string | null
      readonly relationship: string | null
    }
  | { readonly mode: 'already_linked' }

export type AcceptLinkRequestOutcome =
  | { readonly status: 'accepted'; readonly personId: string }
  | { readonly status: 'request_not_found' }
  | { readonly status: 'not_pending' }
  | { readonly status: 'person_not_found' }
  | { readonly status: 'person_already_linked' }
  | { readonly status: 'user_already_in_persons' }

export type DeclineLinkRequestOutcome =
  | { readonly status: 'declined' }
  | { readonly status: 'request_not_found' }
  | { readonly status: 'not_pending' }

function normalizeForMatch(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim()
}

export function doesCandidateMatchSender(
  candidateDisplayName: string,
  senderDisplayName: string,
  senderUsername: string,
): boolean {
  const candidate = normalizeForMatch(candidateDisplayName)
  if (candidate.length < 2) {
    return false
  }
  const senderFull = normalizeForMatch(senderDisplayName)
  const senderUser = normalizeForMatch(senderUsername)
  if (candidate === senderFull || candidate === senderUser) {
    return true
  }
  const tokens = senderFull.split(/\s+/).filter((token) => token.length >= 2)
  return tokens.some((token) => candidate.includes(token) || token.includes(candidate))
}

function sinceWindow(now: Date): Date {
  return new Date(now.getTime() - LINK_REQUEST_WINDOW_MS)
}

export class LinkRequestsService {
  constructor(
    private readonly repository: LinkRequestsRepository,
    private readonly avatars: FileStorage,
    private readonly now: () => Date = () => new Date(),
  ) {}

  async createForPerson(
    callerUserId: string,
    accountId: string,
    personId: string,
    targetUserId: string,
  ): Promise<PendingLinkResult> {
    if (targetUserId === callerUserId) {
      throw new AppError('CANNOT_LINK_SELF')
    }
    const outcome = await this.repository.createForPerson({
      callerUserId,
      accountId,
      personId,
      targetUserId,
      since: sinceWindow(this.now()),
      dailyPairLimit: LINK_REQUEST_DAILY_PAIR_LIMIT,
    })
    switch (outcome.status) {
      case 'created':
        return outcome.pendingLink
      case 'person_not_found':
        throw new AppError('NOT_FOUND', { resource: 'person' })
      case 'target_user_not_found':
        throw new AppError('NOT_FOUND', { resource: 'user' })
      case 'person_already_linked':
        throw new AppError('PERSON_ALREADY_LINKED')
      case 'user_already_in_persons':
        throw new AppError('USER_ALREADY_IN_PERSONS')
      case 'link_request_pending':
        throw new AppError('LINK_REQUEST_PENDING')
      case 'incoming_exists':
        throw new AppError('INCOMING_LINK_REQUEST_EXISTS', {
          linkRequestId: outcome.linkRequestId,
        })
      case 'requests_paused':
        throw new AppError('LINK_REQUESTS_PAUSED')
      case 'daily_limit_reached':
        throw new AppError('LINK_REQUEST_LIMIT_REACHED')
    }
  }

  async createPersonAndLink(
    callerUserId: string,
    accountId: string,
    input: CreatePersonAndLinkInput,
  ): Promise<CreatedPersonWithLink> {
    if (input.userId === callerUserId) {
      throw new AppError('CANNOT_LINK_SELF')
    }
    const outcome = await this.repository.createPersonAndLink({
      callerUserId,
      accountId,
      targetUserId: input.userId,
      nickname: input.nickname,
      relationship: input.relationship,
      tagIds: [...new Set(input.tagIds)],
      since: sinceWindow(this.now()),
      dailyPairLimit: LINK_REQUEST_DAILY_PAIR_LIMIT,
    })
    switch (outcome.status) {
      case 'created':
        return outcome.result
      case 'target_user_not_found':
        throw new AppError('NOT_FOUND', { resource: 'user' })
      case 'invalid_tags':
        throw new AppError('VALIDATION_ERROR', {
          fields: [
            {
              field: 'body.tagIds',
              message:
                'One or more tags do not belong to your account. Refresh your tags and try again.',
            },
          ],
        })
      case 'user_already_in_persons':
        throw new AppError('USER_ALREADY_IN_PERSONS')
      case 'link_request_pending':
        throw new AppError('LINK_REQUEST_PENDING')
      case 'incoming_exists':
        throw new AppError('INCOMING_LINK_REQUEST_EXISTS', {
          linkRequestId: outcome.linkRequestId,
        })
      case 'requests_paused':
        throw new AppError('LINK_REQUESTS_PAUSED')
      case 'daily_limit_reached':
        throw new AppError('LINK_REQUEST_LIMIT_REACHED')
    }
  }

  async cancelForPerson(accountId: string, personId: string): Promise<void> {
    const outcome = await this.repository.cancelForPerson(accountId, personId)
    switch (outcome.status) {
      case 'canceled':
        return
      case 'person_not_found':
        throw new AppError('NOT_FOUND', { resource: 'person' })
      case 'not_pending':
        throw new AppError('LINK_REQUEST_NOT_PENDING')
    }
  }

  async getDetail(
    callerUserId: string,
    accountId: string,
    linkRequestId: string,
  ): Promise<LinkRequestDetail> {
    const stored = await this.repository.findDetailForRecipient(
      callerUserId,
      accountId,
      linkRequestId,
    )
    if (stored === null) {
      throw new AppError('NOT_FOUND', { resource: 'link request' })
    }
    const rankedCandidates = stored.unlinkedCandidates
      .map((candidate) => ({
        ...candidate,
        matchesName: doesCandidateMatchSender(
          candidate.displayName,
          stored.from.displayName,
          stored.from.username,
        ),
      }))
      .sort((left, right) => {
        if (left.matchesName !== right.matchesName) {
          return left.matchesName ? -1 : 1
        }
        return left.displayName.localeCompare(right.displayName, 'es')
      })
      .slice(0, LINK_REQUEST_SUGGESTIONS_LIMIT)
    const avatarPaths: string[] = []
    if (stored.from.avatarPath !== null) {
      avatarPaths.push(stored.from.avatarPath)
    }
    for (const candidate of rankedCandidates) {
      if (candidate.avatarPath !== null) {
        avatarPaths.push(candidate.avatarPath)
      }
    }
    const signedUrls = await this.avatars.createSignedReadUrls(
      avatarPaths,
      AVATAR_READ_URL_TTL_SECONDS,
    )
    return {
      id: stored.id,
      status: stored.status,
      from: {
        userId: stored.from.userId,
        displayName: stored.from.displayName,
        username: stored.from.username,
        avatarUrl:
          stored.from.avatarPath === null ? null : (signedUrls.get(stored.from.avatarPath) ?? null),
      },
      theirLabel: computeTheirLabel(stored.senderPerson, stored.recipientDisplayName),
      alreadyLinkedPerson: stored.alreadyLinkedPerson,
      suggestions: rankedCandidates.map((candidate) => ({
        personId: candidate.personId,
        displayName: candidate.displayName,
        relationship: candidate.relationship,
        avatarUrl:
          candidate.avatarPath === null ? null : (signedUrls.get(candidate.avatarPath) ?? null),
        matchesName: candidate.matchesName,
      })),
    }
  }

  async accept(
    callerUserId: string,
    accountId: string,
    linkRequestId: string,
    input: AcceptLinkRequestInput,
  ): Promise<{ readonly personId: string }> {
    const outcome = await this.repository.accept(callerUserId, accountId, linkRequestId, input)
    switch (outcome.status) {
      case 'accepted':
        return { personId: outcome.personId }
      case 'request_not_found':
        throw new AppError('NOT_FOUND', { resource: 'link request' })
      case 'not_pending':
        throw new AppError('LINK_REQUEST_NOT_PENDING')
      case 'person_not_found':
        throw new AppError('NOT_FOUND', { resource: 'person' })
      case 'person_already_linked':
        throw new AppError('PERSON_ALREADY_LINKED')
      case 'user_already_in_persons':
        throw new AppError('USER_ALREADY_IN_PERSONS')
    }
  }

  async decline(callerUserId: string, linkRequestId: string): Promise<void> {
    const outcome = await this.repository.decline(callerUserId, linkRequestId)
    switch (outcome.status) {
      case 'declined':
        return
      case 'request_not_found':
        throw new AppError('NOT_FOUND', { resource: 'link request' })
      case 'not_pending':
        throw new AppError('LINK_REQUEST_NOT_PENDING')
    }
  }
}
