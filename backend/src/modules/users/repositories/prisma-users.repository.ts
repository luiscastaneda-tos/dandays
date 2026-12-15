import type { Prisma, PrismaClient } from '../../../generated/prisma/client'
import type { UsersRepository } from '../users.repository'
import type { StoredUserSearchHit, UserSearchCriteria } from '../users.service'

export class PrismaUsersRepository implements UsersRepository {
  constructor(private readonly prisma: PrismaClient) {}

  async searchByCriteria(criteria: UserSearchCriteria): Promise<readonly StoredUserSearchHit[]> {
    const matchConditions: Prisma.UserWhereInput[] = [
      { username: { startsWith: criteria.usernamePrefix, mode: 'insensitive' } },
    ]
    if (criteria.displayNameQuery !== null) {
      matchConditions.push({
        displayName: { contains: criteria.displayNameQuery, mode: 'insensitive' },
      })
    }
    const rows = await this.prisma.user.findMany({
      where: {
        id: { not: criteria.excludeUserId },
        OR: matchConditions,
      },
      orderBy: [{ username: 'asc' }, { id: 'asc' }],
      take: criteria.limit,
      select: {
        id: true,
        username: true,
        displayName: true,
        avatarPath: true,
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
      }
    })
  }
}
