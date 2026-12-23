import { Prisma, type PrismaClient } from '../../../generated/prisma/client'
import type {
  CreateLinkForPersonParams,
  CreatePersonAndLinkParams,
  LinkRequestsRepository,
} from '../link-requests.repository'
import type {
  AcceptLinkRequestInput,
  AcceptLinkRequestOutcome,
  CancelLinkRequestOutcome,
  CreateLinkRequestOutcome,
  CreatePersonAndLinkOutcome,
  DeclineLinkRequestOutcome,
  StoredLinkRequestDetail,
} from '../link-requests.service'

const UNIQUE_VIOLATION = 'P2002'

function isUniqueViolation(error: unknown): boolean {
  return error instanceof Prisma.PrismaClientKnownRequestError && error.code === UNIQUE_VIOLATION
}

async function markRequestNotificationRead(
  tx: Prisma.TransactionClient,
  recipientUserId: string,
  linkRequestId: string,
): Promise<void> {
  await tx.notification.updateMany({
    where: {
      userId: recipientUserId,
      type: 'invitation_received',
      readAt: null,
      payload: { path: ['linkRequestId'], equals: linkRequestId },
    },
    data: { readAt: new Date() },
  })
}

export class PrismaLinkRequestsRepository implements LinkRequestsRepository {
  constructor(private readonly prisma: PrismaClient) {}

  async createForPerson(params: CreateLinkForPersonParams): Promise<CreateLinkRequestOutcome> {
    try {
      return await this.prisma.$transaction(async (tx): Promise<CreateLinkRequestOutcome> => {
        const [person, targetUser] = await Promise.all([
          tx.person.findUnique({
            where: { id_accountId: { id: params.personId, accountId: params.accountId } },
            select: { id: true, linkedUserId: true },
          }),
          tx.user.findUnique({
            where: { id: params.targetUserId },
            select: { id: true, username: true, displayName: true, acceptsLinkRequests: true },
          }),
        ])
        if (person === null) {
          return { status: 'person_not_found' }
        }
        if (targetUser === null) {
          return { status: 'target_user_not_found' }
        }
        if (person.linkedUserId !== null) {
          return { status: 'person_already_linked' }
        }
        const precheck = await this.checkCanSend(
          tx,
          params.callerUserId,
          params.accountId,
          params.targetUserId,
          params.personId,
          targetUser.acceptsLinkRequests,
          params.since,
          params.dailyPairLimit,
        )
        if (precheck !== null) {
          return precheck
        }
        const created = await tx.personLinkRequest.create({
          data: {
            fromUserId: params.callerUserId,
            fromAccountId: params.accountId,
            personId: params.personId,
            toUserId: params.targetUserId,
            status: 'pending',
          },
          select: { id: true, createdAt: true },
        })
        await tx.notification.create({
          data: {
            userId: params.targetUserId,
            type: 'invitation_received',
            payload: { actorUserId: params.callerUserId, linkRequestId: created.id },
          },
        })
        return {
          status: 'created',
          pendingLink: {
            linkRequestId: created.id,
            toUser: {
              id: targetUser.id,
              username: targetUser.username,
              displayName: targetUser.displayName,
            },
            sentAt: created.createdAt.toISOString(),
          },
        }
      })
    } catch (error: unknown) {
      if (!isUniqueViolation(error)) {
        throw error
      }
      const incoming = await this.findIncomingPending(params.callerUserId, params.targetUserId)
      return incoming === null
        ? { status: 'link_request_pending' }
        : { status: 'incoming_exists', linkRequestId: incoming.id }
    }
  }

  async createPersonAndLink(
    params: CreatePersonAndLinkParams,
  ): Promise<CreatePersonAndLinkOutcome> {
    try {
      return await this.prisma.$transaction(async (tx): Promise<CreatePersonAndLinkOutcome> => {
        const targetUser = await tx.user.findUnique({
          where: { id: params.targetUserId },
          select: { id: true, username: true, displayName: true, acceptsLinkRequests: true },
        })
        if (targetUser === null) {
          return { status: 'target_user_not_found' }
        }
        if (params.tagIds.length > 0) {
          const ownedCount = await tx.tag.count({
            where: { accountId: params.accountId, id: { in: [...params.tagIds] } },
          })
          if (ownedCount !== params.tagIds.length) {
            return { status: 'invalid_tags' }
          }
        }
        const precheck = await this.checkCanSend(
          tx,
          params.callerUserId,
          params.accountId,
          params.targetUserId,
          null,
          targetUser.acceptsLinkRequests,
          params.since,
          params.dailyPairLimit,
        )
        if (precheck !== null) {
          return precheck
        }
        const resolvedNickname =
          params.nickname !== null && params.nickname.trim() !== ''
            ? params.nickname.trim()
            : targetUser.displayName
        const person = await tx.person.create({
          data: {
            accountId: params.accountId,
            nickname: resolvedNickname,
            relationship: params.relationship,
            ...(params.tagIds.length === 0
              ? {}
              : {
                  tags: {
                    create: params.tagIds.map((tagId) => ({ tagId })),
                  },
                }),
          },
          select: { id: true },
        })
        const created = await tx.personLinkRequest.create({
          data: {
            fromUserId: params.callerUserId,
            fromAccountId: params.accountId,
            personId: person.id,
            toUserId: params.targetUserId,
            status: 'pending',
          },
          select: { id: true, createdAt: true },
        })
        await tx.notification.create({
          data: {
            userId: params.targetUserId,
            type: 'invitation_received',
            payload: { actorUserId: params.callerUserId, linkRequestId: created.id },
          },
        })
        return {
          status: 'created',
          result: {
            personId: person.id,
            displayName: resolvedNickname,
            pendingLink: {
              linkRequestId: created.id,
              toUser: {
                id: targetUser.id,
                username: targetUser.username,
                displayName: targetUser.displayName,
              },
              sentAt: created.createdAt.toISOString(),
            },
          },
        }
      })
    } catch (error: unknown) {
      if (!isUniqueViolation(error)) {
        throw error
      }
      const incoming = await this.findIncomingPending(params.callerUserId, params.targetUserId)
      return incoming === null
        ? { status: 'link_request_pending' }
        : { status: 'incoming_exists', linkRequestId: incoming.id }
    }
  }

  async cancelForPerson(accountId: string, personId: string): Promise<CancelLinkRequestOutcome> {
    return this.prisma.$transaction(async (tx): Promise<CancelLinkRequestOutcome> => {
      const person = await tx.person.findUnique({
        where: { id_accountId: { id: personId, accountId } },
        select: { id: true },
      })
      if (person === null) {
        return { status: 'person_not_found' }
      }
      const pending = await tx.personLinkRequest.findFirst({
        where: { personId, fromAccountId: accountId, status: 'pending' },
        select: { id: true, toUserId: true },
      })
      if (pending === null) {
        return { status: 'not_pending' }
      }
      await tx.personLinkRequest.update({
        where: { id: pending.id },
        data: { status: 'canceled' },
      })
      await markRequestNotificationRead(tx, pending.toUserId, pending.id)
      return { status: 'canceled' }
    })
  }

  async findDetailForRecipient(
    callerUserId: string,
    accountId: string,
    linkRequestId: string,
  ): Promise<StoredLinkRequestDetail | null> {
    const request = await this.prisma.personLinkRequest.findFirst({
      where: { id: linkRequestId, toUserId: callerUserId },
      select: {
        id: true,
        status: true,
        fromUserId: true,
        fromUser: {
          select: { id: true, displayName: true, username: true, avatarPath: true },
        },
        person: {
          select: { relationship: true, fullName: true, nickname: true },
        },
      },
    })
    if (request === null) {
      return null
    }
    const [recipient, alreadyLinked, unlinkedRows] = await Promise.all([
      this.prisma.user.findUnique({
        where: { id: callerUserId },
        select: { displayName: true },
      }),
      this.prisma.person.findFirst({
        where: { accountId, linkedUserId: request.fromUserId },
        select: {
          id: true,
          fullName: true,
          nickname: true,
          linkedUser: { select: { displayName: true } },
        },
      }),
      this.prisma.person.findMany({
        where: { accountId, linkedUserId: null },
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
        take: 100,
        select: {
          id: true,
          fullName: true,
          nickname: true,
          relationship: true,
          avatarPath: true,
        },
      }),
    ])
    return {
      id: request.id,
      status: request.status,
      from: {
        userId: request.fromUser.id,
        displayName: request.fromUser.displayName,
        username: request.fromUser.username,
        avatarPath: request.fromUser.avatarPath,
      },
      senderPerson: {
        relationship: request.person.relationship,
        nickname: request.person.nickname ?? request.person.fullName,
      },
      recipientDisplayName: recipient?.displayName ?? null,
      alreadyLinkedPerson:
        alreadyLinked === null
          ? null
          : {
              personId: alreadyLinked.id,
              displayName:
                alreadyLinked.nickname ??
                alreadyLinked.fullName ??
                alreadyLinked.linkedUser?.displayName ??
                '',
            },
      unlinkedCandidates: unlinkedRows.map((row) => ({
        personId: row.id,
        displayName: row.nickname ?? row.fullName ?? '',
        relationship: row.relationship,
        avatarPath: row.avatarPath,
      })),
    }
  }

  async accept(
    callerUserId: string,
    accountId: string,
    linkRequestId: string,
    input: AcceptLinkRequestInput,
  ): Promise<AcceptLinkRequestOutcome> {
    try {
      return await this.prisma.$transaction(async (tx): Promise<AcceptLinkRequestOutcome> => {
        const request = await tx.personLinkRequest.findFirst({
          where: { id: linkRequestId, toUserId: callerUserId },
          select: {
            id: true,
            status: true,
            fromUserId: true,
            fromAccountId: true,
            personId: true,
            person: { select: { linkedUserId: true } },
          },
        })
        if (request === null) {
          return { status: 'request_not_found' }
        }
        if (request.status !== 'pending') {
          return { status: 'not_pending' }
        }
        if (request.person.linkedUserId !== null) {
          return { status: 'person_already_linked' }
        }
        const senderAlreadyLinked = await tx.person.findFirst({
          where: { accountId: request.fromAccountId, linkedUserId: callerUserId },
          select: { id: true },
        })
        if (senderAlreadyLinked !== null) {
          return { status: 'user_already_in_persons' }
        }
        const recipientAlreadyLinked = await tx.person.findFirst({
          where: { accountId, linkedUserId: request.fromUserId },
          select: { id: true },
        })
        let recipientPersonId: string
        if (input.mode === 'existing') {
          if (recipientAlreadyLinked !== null) {
            return { status: 'user_already_in_persons' }
          }
          const target = await tx.person.findUnique({
            where: { id_accountId: { id: input.personId, accountId } },
            select: { id: true, linkedUserId: true },
          })
          if (target === null) {
            return { status: 'person_not_found' }
          }
          if (target.linkedUserId !== null) {
            return { status: 'person_already_linked' }
          }
          await tx.person.update({
            where: { id_accountId: { id: target.id, accountId } },
            data: { linkedUserId: request.fromUserId },
          })
          recipientPersonId = target.id
        } else if (input.mode === 'new') {
          if (recipientAlreadyLinked !== null) {
            return { status: 'user_already_in_persons' }
          }
          const created = await tx.person.create({
            data: {
              accountId,
              linkedUserId: request.fromUserId,
              nickname: input.nickname,
              relationship: input.relationship,
            },
            select: { id: true },
          })
          recipientPersonId = created.id
        } else {
          if (recipientAlreadyLinked === null) {
            return { status: 'person_not_found' }
          }
          recipientPersonId = recipientAlreadyLinked.id
        }
        await tx.person.update({
          where: { id_accountId: { id: request.personId, accountId: request.fromAccountId } },
          data: { linkedUserId: callerUserId },
        })
        await tx.personLinkRequest.update({
          where: { id: request.id },
          data: { status: 'accepted' },
        })
        await markRequestNotificationRead(tx, callerUserId, request.id)
        await tx.notification.create({
          data: {
            userId: request.fromUserId,
            type: 'invitation_accepted',
            payload: {
              actorUserId: callerUserId,
              linkRequestId: request.id,
              personId: request.personId,
            },
          },
        })
        return { status: 'accepted', personId: recipientPersonId }
      })
    } catch (error: unknown) {
      if (isUniqueViolation(error)) {
        return { status: 'user_already_in_persons' }
      }
      throw error
    }
  }

  async decline(callerUserId: string, linkRequestId: string): Promise<DeclineLinkRequestOutcome> {
    return this.prisma.$transaction(async (tx): Promise<DeclineLinkRequestOutcome> => {
      const request = await tx.personLinkRequest.findFirst({
        where: { id: linkRequestId, toUserId: callerUserId },
        select: { id: true, status: true },
      })
      if (request === null) {
        return { status: 'request_not_found' }
      }
      if (request.status !== 'pending') {
        return { status: 'not_pending' }
      }
      await tx.personLinkRequest.update({
        where: { id: request.id },
        data: { status: 'declined' },
      })
      await markRequestNotificationRead(tx, callerUserId, request.id)
      return { status: 'declined' }
    })
  }

  private async checkCanSend(
    tx: Prisma.TransactionClient,
    callerUserId: string,
    accountId: string,
    targetUserId: string,
    personId: string | null,
    targetAcceptsRequests: boolean,
    since: Date,
    dailyPairLimit: number,
  ): Promise<
    | { readonly status: 'user_already_in_persons' }
    | { readonly status: 'incoming_exists'; readonly linkRequestId: string }
    | { readonly status: 'link_request_pending' }
    | { readonly status: 'requests_paused' }
    | { readonly status: 'daily_limit_reached' }
    | null
  > {
    const [existingLinked, incoming, outgoingByAccount, outgoingByPerson, recentCount] =
      await Promise.all([
        tx.person.findFirst({
          where: { accountId, linkedUserId: targetUserId },
          select: { id: true },
        }),
        tx.personLinkRequest.findFirst({
          where: { fromUserId: targetUserId, toUserId: callerUserId, status: 'pending' },
          select: { id: true },
        }),
        tx.personLinkRequest.findFirst({
          where: { fromAccountId: accountId, toUserId: targetUserId, status: 'pending' },
          select: { id: true },
        }),
        personId === null
          ? Promise.resolve(null)
          : tx.personLinkRequest.findFirst({
              where: { personId, status: 'pending' },
              select: { id: true },
            }),
        tx.personLinkRequest.count({
          where: {
            fromAccountId: accountId,
            toUserId: targetUserId,
            createdAt: { gte: since },
          },
        }),
      ])
    if (existingLinked !== null) {
      return { status: 'user_already_in_persons' }
    }
    if (incoming !== null) {
      return { status: 'incoming_exists', linkRequestId: incoming.id }
    }
    if (outgoingByAccount !== null || outgoingByPerson !== null) {
      return { status: 'link_request_pending' }
    }
    if (!targetAcceptsRequests) {
      return { status: 'requests_paused' }
    }
    if (recentCount >= dailyPairLimit) {
      return { status: 'daily_limit_reached' }
    }
    return null
  }

  private async findIncomingPending(
    callerUserId: string,
    targetUserId: string,
  ): Promise<{ id: string } | null> {
    return await this.prisma.personLinkRequest.findFirst({
      where: { fromUserId: targetUserId, toUserId: callerUserId, status: 'pending' },
      select: { id: true },
    })
  }
}
