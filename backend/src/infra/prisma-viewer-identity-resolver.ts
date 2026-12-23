import type { PrismaClient } from '../generated/prisma/client'
import type {
  ViewerIdentityResolver,
  ViewerPersonOverride,
} from '../shared/persons/viewer-identity-resolver'

export class PrismaViewerIdentityResolver implements ViewerIdentityResolver {
  constructor(private readonly prisma: PrismaClient) {}

  async findOverridesByAccount(
    viewerAccountId: string,
    userIds: readonly string[],
  ): Promise<ReadonlyMap<string, ViewerPersonOverride>> {
    const unique = [...new Set(userIds)]
    if (unique.length === 0) {
      return new Map()
    }
    const rows = await this.prisma.person.findMany({
      where: {
        accountId: viewerAccountId,
        linkedUserId: { in: unique },
      },
      select: {
        linkedUserId: true,
        nickname: true,
        fullName: true,
        avatarPath: true,
      },
    })
    return this.toMap(rows)
  }

  async findOverridesByUser(
    viewerUserId: string,
    userIds: readonly string[],
  ): Promise<ReadonlyMap<string, ViewerPersonOverride>> {
    const unique = [...new Set(userIds)]
    if (unique.length === 0) {
      return new Map()
    }
    const rows = await this.prisma.person.findMany({
      where: {
        linkedUserId: { in: unique },
        account: {
          type: 'personal',
          members: { some: { userId: viewerUserId, role: 'owner' } },
        },
      },
      select: {
        linkedUserId: true,
        nickname: true,
        fullName: true,
        avatarPath: true,
      },
    })
    return this.toMap(rows)
  }

  private toMap(
    rows: readonly {
      readonly linkedUserId: string | null
      readonly nickname: string | null
      readonly fullName: string | null
      readonly avatarPath: string | null
    }[],
  ): ReadonlyMap<string, ViewerPersonOverride> {
    const map = new Map<string, ViewerPersonOverride>()
    for (const row of rows) {
      if (row.linkedUserId !== null) {
        map.set(row.linkedUserId, {
          nickname: row.nickname,
          fullName: row.fullName,
          avatarPath: row.avatarPath,
        })
      }
    }
    return map
  }
}
