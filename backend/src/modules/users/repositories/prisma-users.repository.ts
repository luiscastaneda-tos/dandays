import type { Prisma, PrismaClient } from '../../../generated/prisma/client'
import type { UsersRepository } from '../users.repository'
import type { StoredUserSearchHit, UserSearchCriteria } from '../users.service'

export class PrismaUsersRepository implements UsersRepository {
  constructor(private readonly prisma: PrismaClient) {}

  async searchByCriteria(criteria: UserSearchCriteria): Promise<readonly StoredUserSearchHit[]> {
    const openMatchConditions: Prisma.UserWhereInput[] = [
      { username: { startsWith: criteria.usernamePrefix, mode: 'insensitive' } },
    ]
    if (criteria.displayNameQuery !== null) {
      openMatchConditions.push({
        displayName: { contains: criteria.displayNameQuery, mode: 'insensitive' },
      })
    }
    const existingRelationConditions: Prisma.UserWhereInput[] = [
      { linkedPersons: { some: { accountId: criteria.accountId } } },
      { receivedLinkRequests: { some: { fromAccountId: criteria.accountId, status: 'pending' } } },
      { sentLinkRequests: { some: { toUserId: criteria.excludeUserId, status: 'pending' } } },
    ]
    const rows = await this.prisma.user.findMany({
      where: {
        id: { not: criteria.excludeUserId },
        OR: [
          {
            discoverableBy: 'name_or_username',
            OR: openMatchConditions,
          },
          {
            discoverableBy: 'username_only',
            username: { equals: criteria.usernamePrefix },
          },
          {
            discoverableBy: 'username_only',
            AND: [{ OR: openMatchConditions }, { OR: existingRelationConditions }],
          },
        ],
      },
      orderBy: [{ username: 'asc' }, { id: 'asc' }],
      take: criteria.limit,
      select: {
        id: true,
        username: true,
        displayName: true,
        avatarPath: true,
        acceptsLinkRequests: true,
        linkedPersons: {
          where: { accountId: criteria.accountId },
          select: { id: true },
          take: 1,
        },
        receivedLinkRequests: {
          where: { fromAccountId: criteria.accountId, status: 'pending' },
          select: { id: true, personId: true },
          take: 1,
        },
        sentLinkRequests: {
          where: { toUserId: criteria.excludeUserId, status: 'pending' },
          select: { id: true },
          take: 1,
        },
      },
    })
    return rows.map((row) => {
      const linkedPerson = row.linkedPersons[0]
      if (linkedPerson !== undefined) {
        return {
          id: row.id,
          username: row.username,
          displayName: row.displayName,
          avatarPath: row.avatarPath,
          personId: linkedPerson.id,
          relationStatus: 'linked',
          linkRequestId: null,
          acceptsRequests: row.acceptsLinkRequests,
        }
      }
      const outgoing = row.receivedLinkRequests[0]
      if (outgoing !== undefined) {
        return {
          id: row.id,
          username: row.username,
          displayName: row.displayName,
          avatarPath: row.avatarPath,
          personId: outgoing.personId,
          relationStatus: 'outgoing_pending',
          linkRequestId: outgoing.id,
          acceptsRequests: row.acceptsLinkRequests,
        }
      }
      const incoming = row.sentLinkRequests[0]
      if (incoming !== undefined) {
        return {
          id: row.id,
          username: row.username,
          displayName: row.displayName,
          avatarPath: row.avatarPath,
          personId: null,
          relationStatus: 'incoming_pending',
          linkRequestId: incoming.id,
          acceptsRequests: row.acceptsLinkRequests,
        }
      }
      return {
        id: row.id,
        username: row.username,
        displayName: row.displayName,
        avatarPath: row.avatarPath,
        personId: null,
        relationStatus: 'none',
        linkRequestId: null,
        acceptsRequests: row.acceptsLinkRequests,
      }
    })
  }
}
