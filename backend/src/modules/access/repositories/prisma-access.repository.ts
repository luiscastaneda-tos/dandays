import type { Prisma, PrismaClient } from '../../../generated/prisma/client'
import type { AccessRepository } from '../access.repository'
import type {
  FolderGrantInput,
  MemoryGrantInput,
  StoredDirectGrant,
  StoredFolderAccess,
  StoredGrantTarget,
  StoredInheritedGrant,
  StoredMemoryAccess,
  UpdateAccessOutcome,
} from '../access.service'

type PrismaExecutor = PrismaClient | Prisma.TransactionClient

interface FolderNodeRow {
  readonly id: string
  readonly name: string
  readonly parentId: string | null
  readonly inheritsAccess: boolean
}

interface GrantRow {
  readonly folderId: string | null
  readonly memoryId: string | null
  readonly level: 'comment' | 'contribute'
  readonly person: {
    readonly id: string
    readonly nickname: string | null
    readonly avatarPath: string | null
    readonly linkedUserId: string | null
    readonly linkedUser: { readonly displayName: string; readonly avatarPath: string | null } | null
  } | null
  readonly tag: {
    readonly id: string
    readonly name: string
    readonly persons: readonly {
      readonly person: { readonly linkedUserId: string | null }
    }[]
  } | null
}

const GRANT_SELECT = {
  folderId: true,
  memoryId: true,
  level: true,
  person: {
    select: {
      id: true,
      nickname: true,
      avatarPath: true,
      linkedUserId: true,
      linkedUser: { select: { displayName: true, avatarPath: true } },
    },
  },
  tag: {
    select: {
      id: true,
      name: true,
      persons: {
        select: { person: { select: { linkedUserId: true } } },
      },
    },
  },
} as const

function toStoredTarget(row: GrantRow): StoredGrantTarget | null {
  if (row.person !== null) {
    return {
      type: 'person',
      id: row.person.id,
      displayName: row.person.nickname ?? row.person.linkedUser?.displayName ?? '',
      avatarPath: row.person.avatarPath ?? row.person.linkedUser?.avatarPath ?? null,
      linked: row.person.linkedUserId !== null,
    }
  }
  if (row.tag !== null) {
    const linkedCount = row.tag.persons.filter((entry) => entry.person.linkedUserId !== null).length
    return {
      type: 'tag',
      id: row.tag.id,
      name: row.tag.name,
      personCount: row.tag.persons.length,
      linkedCount,
    }
  }
  return null
}

function collectAncestorFolders(
  startFolderId: string | null,
  byId: ReadonlyMap<string, FolderNodeRow>,
  startInherits: boolean,
): FolderNodeRow[] {
  if (!startInherits || startFolderId === null) {
    return []
  }
  const chain: FolderNodeRow[] = []
  const visited = new Set<string>()
  let cursor: string | null = startFolderId
  while (cursor !== null && !visited.has(cursor)) {
    visited.add(cursor)
    const node = byId.get(cursor)
    if (node === undefined) {
      break
    }
    chain.push(node)
    if (!node.inheritsAccess) {
      break
    }
    cursor = node.parentId
  }
  return chain
}

function collectEffectiveUserLevels(
  grants: readonly GrantRow[],
  excludeUserId: string,
): Map<string, 'comment' | 'contribute'> {
  const levels = new Map<string, 'comment' | 'contribute'>()
  const upgrade = (userId: string, level: 'comment' | 'contribute') => {
    if (userId === excludeUserId) {
      return
    }
    const current = levels.get(userId)
    if (current === undefined || (current === 'comment' && level === 'contribute')) {
      levels.set(userId, level)
    }
  }
  for (const grant of grants) {
    if (grant.person?.linkedUserId !== null && grant.person?.linkedUserId !== undefined) {
      upgrade(grant.person.linkedUserId, grant.level)
    } else if (grant.tag !== null) {
      for (const entry of grant.tag.persons) {
        if (entry.person.linkedUserId !== null) {
          upgrade(entry.person.linkedUserId, 'comment')
        }
      }
    }
  }
  return levels
}

async function validateTargetsBelongToAccount(
  db: PrismaExecutor,
  accountId: string,
  grants: readonly (FolderGrantInput | MemoryGrantInput)[],
): Promise<boolean> {
  const personIds = [
    ...new Set(grants.flatMap((grant) => (grant.personId !== undefined ? [grant.personId] : []))),
  ]
  const tagIds = [
    ...new Set(grants.flatMap((grant) => (grant.tagId !== undefined ? [grant.tagId] : []))),
  ]
  const [validPersons, validTags] = await Promise.all([
    personIds.length === 0
      ? Promise.resolve(0)
      : db.person.count({ where: { accountId, id: { in: personIds } } }),
    tagIds.length === 0
      ? Promise.resolve(0)
      : db.tag.count({ where: { accountId, id: { in: tagIds } } }),
  ])
  return validPersons === personIds.length && validTags === tagIds.length
}

export class PrismaAccessRepository implements AccessRepository {
  constructor(private readonly prisma: PrismaClient) {}

  async getFolderAccess(accountId: string, folderId: string): Promise<StoredFolderAccess | null> {
    return await this.loadFolderAccess(this.prisma, accountId, folderId)
  }

  async replaceFolderAccess(input: {
    readonly accountId: string
    readonly actorUserId: string
    readonly folderId: string
    readonly inheritsAccess: boolean
    readonly grants: readonly FolderGrantInput[]
  }): Promise<UpdateAccessOutcome<StoredFolderAccess>> {
    return await this.prisma.$transaction(
      async (tx): Promise<UpdateAccessOutcome<StoredFolderAccess>> => {
        const allFolders = await tx.folder.findMany({
          where: { accountId: input.accountId },
          select: { id: true, name: true, parentId: true, inheritsAccess: true },
        })
        const byId = new Map(allFolders.map((folder) => [folder.id, folder]))
        const folder = byId.get(input.folderId)
        if (folder === undefined) {
          return { status: 'not_found' }
        }
        const targetsValid = await validateTargetsBelongToAccount(tx, input.accountId, input.grants)
        if (!targetsValid) {
          return { status: 'invalid_targets' }
        }

        const beforeAncestors = collectAncestorFolders(folder.parentId, byId, folder.inheritsAccess)
        const beforeFolderIds = [folder.id, ...beforeAncestors.map((item) => item.id)]
        const beforeGrants = await tx.accessGrant.findMany({
          where: { accountId: input.accountId, folderId: { in: beforeFolderIds } },
          select: GRANT_SELECT,
        })
        const beforeUsers = collectEffectiveUserLevels(beforeGrants, input.actorUserId)

        await tx.folder.update({
          where: { id_accountId: { id: folder.id, accountId: input.accountId } },
          data: { inheritsAccess: input.inheritsAccess },
        })
        await tx.accessGrant.deleteMany({
          where: { accountId: input.accountId, folderId: folder.id },
        })
        if (input.grants.length > 0) {
          await tx.accessGrant.createMany({
            data: input.grants.map((grant) => ({
              accountId: input.accountId,
              folderId: folder.id,
              personId: grant.personId ?? null,
              tagId: grant.tagId ?? null,
              level: 'comment',
              grantedByUserId: input.actorUserId,
            })),
          })
        }

        const afterAncestors = collectAncestorFolders(folder.parentId, byId, input.inheritsAccess)
        const afterFolderIds = [folder.id, ...afterAncestors.map((item) => item.id)]
        const afterGrants = await tx.accessGrant.findMany({
          where: { accountId: input.accountId, folderId: { in: afterFolderIds } },
          select: GRANT_SELECT,
        })
        const afterUsers = collectEffectiveUserLevels(afterGrants, input.actorUserId)

        const newlySharedUserIds: string[] = []
        for (const userId of afterUsers.keys()) {
          if (!beforeUsers.has(userId)) {
            newlySharedUserIds.push(userId)
          }
        }

        const data = await this.loadFolderAccess(tx, input.accountId, folder.id)
        if (data === null) {
          return { status: 'not_found' }
        }
        return {
          status: 'updated',
          data,
          newlySharedUserIds,
          newlyCollabUserIds: [],
        }
      },
    )
  }

  async getMemoryAccess(accountId: string, memoryId: string): Promise<StoredMemoryAccess | null> {
    return await this.loadMemoryAccess(this.prisma, accountId, memoryId)
  }

  async replaceMemoryAccess(input: {
    readonly accountId: string
    readonly actorUserId: string
    readonly memoryId: string
    readonly grants: readonly MemoryGrantInput[]
  }): Promise<UpdateAccessOutcome<StoredMemoryAccess>> {
    return await this.prisma.$transaction(
      async (tx): Promise<UpdateAccessOutcome<StoredMemoryAccess>> => {
        const memory = await tx.memory.findUnique({
          where: { id_accountId: { id: input.memoryId, accountId: input.accountId } },
          select: { id: true, folderId: true },
        })
        if (memory === null) {
          return { status: 'not_found' }
        }
        const targetsValid = await validateTargetsBelongToAccount(tx, input.accountId, input.grants)
        if (!targetsValid) {
          return { status: 'invalid_targets' }
        }
        const allFolders = await tx.folder.findMany({
          where: { accountId: input.accountId },
          select: { id: true, name: true, parentId: true, inheritsAccess: true },
        })
        const byId = new Map(allFolders.map((folder) => [folder.id, folder]))
        const ancestorFolders = collectAncestorFolders(memory.folderId, byId, true)
        const ancestorIds = ancestorFolders.map((item) => item.id)

        const beforeGrants = await tx.accessGrant.findMany({
          where: {
            accountId: input.accountId,
            OR: [
              { memoryId: memory.id },
              ...(ancestorIds.length > 0 ? [{ folderId: { in: ancestorIds } }] : []),
            ],
          },
          select: GRANT_SELECT,
        })
        const beforeUsers = collectEffectiveUserLevels(beforeGrants, input.actorUserId)

        await tx.accessGrant.deleteMany({
          where: { accountId: input.accountId, memoryId: memory.id },
        })
        if (input.grants.length > 0) {
          await tx.accessGrant.createMany({
            data: input.grants.map((grant) => ({
              accountId: input.accountId,
              memoryId: memory.id,
              personId: grant.personId ?? null,
              tagId: grant.tagId ?? null,
              level: grant.level,
              grantedByUserId: input.actorUserId,
            })),
          })
        }

        const afterGrants = await tx.accessGrant.findMany({
          where: {
            accountId: input.accountId,
            OR: [
              { memoryId: memory.id },
              ...(ancestorIds.length > 0 ? [{ folderId: { in: ancestorIds } }] : []),
            ],
          },
          select: GRANT_SELECT,
        })
        const afterUsers = collectEffectiveUserLevels(afterGrants, input.actorUserId)

        const newlySharedUserIds: string[] = []
        const newlyCollabUserIds: string[] = []
        for (const [userId, afterLevel] of afterUsers.entries()) {
          const beforeLevel = beforeUsers.get(userId)
          if (afterLevel === 'contribute' && beforeLevel !== 'contribute') {
            newlyCollabUserIds.push(userId)
          } else if (afterLevel === 'comment' && beforeLevel === undefined) {
            newlySharedUserIds.push(userId)
          }
        }

        const data = await this.loadMemoryAccess(tx, input.accountId, memory.id)
        if (data === null) {
          return { status: 'not_found' }
        }
        return {
          status: 'updated',
          data,
          newlySharedUserIds,
          newlyCollabUserIds,
        }
      },
    )
  }

  private async loadFolderAccess(
    db: PrismaExecutor,
    accountId: string,
    folderId: string,
  ): Promise<StoredFolderAccess | null> {
    const allFolders = await db.folder.findMany({
      where: { accountId },
      select: { id: true, name: true, parentId: true, inheritsAccess: true },
    })
    const byId = new Map(allFolders.map((folder) => [folder.id, folder]))
    const folder = byId.get(folderId)
    if (folder === undefined) {
      return null
    }
    const parentNode = folder.parentId === null ? undefined : byId.get(folder.parentId)
    const ancestors = collectAncestorFolders(folder.parentId, byId, folder.inheritsAccess)
    const folderIds = [folder.id, ...ancestors.map((item) => item.id)]
    const rows = await db.accessGrant.findMany({
      where: { accountId, folderId: { in: folderIds } },
      orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
      select: GRANT_SELECT,
    })

    const direct: StoredDirectGrant[] = []
    const inherited: StoredInheritedGrant[] = []
    for (const row of rows) {
      const target = toStoredTarget(row)
      if (target === null) {
        continue
      }
      if (row.folderId === folder.id) {
        direct.push({ target, level: 'comment' })
      } else if (row.folderId !== null) {
        const source = byId.get(row.folderId)
        if (source !== undefined) {
          inherited.push({
            fromFolder: { id: source.id, name: source.name },
            target,
            level: 'comment',
          })
        }
      }
    }

    return {
      inheritsAccess: folder.inheritsAccess,
      parent: parentNode === undefined ? null : { id: parentNode.id, name: parentNode.name },
      direct,
      inherited,
    }
  }

  private async loadMemoryAccess(
    db: PrismaExecutor,
    accountId: string,
    memoryId: string,
  ): Promise<StoredMemoryAccess | null> {
    const memory = await db.memory.findUnique({
      where: { id_accountId: { id: memoryId, accountId } },
      select: { id: true, folderId: true },
    })
    if (memory === null) {
      return null
    }
    const allFolders = await db.folder.findMany({
      where: { accountId },
      select: { id: true, name: true, parentId: true, inheritsAccess: true },
    })
    const byId = new Map(allFolders.map((folder) => [folder.id, folder]))
    const parentFolder = byId.get(memory.folderId)
    if (parentFolder === undefined) {
      return null
    }
    const ancestors = collectAncestorFolders(memory.folderId, byId, true)
    const ancestorIds = ancestors.map((item) => item.id)
    const rows = await db.accessGrant.findMany({
      where: {
        accountId,
        OR: [
          { memoryId: memory.id },
          ...(ancestorIds.length > 0 ? [{ folderId: { in: ancestorIds } }] : []),
        ],
      },
      orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
      select: GRANT_SELECT,
    })

    const direct: StoredDirectGrant[] = []
    const inherited: StoredInheritedGrant[] = []
    for (const row of rows) {
      const target = toStoredTarget(row)
      if (target === null) {
        continue
      }
      if (row.memoryId === memory.id) {
        direct.push({ target, level: row.level })
      } else if (row.folderId !== null) {
        const source = byId.get(row.folderId)
        if (source !== undefined) {
          inherited.push({
            fromFolder: { id: source.id, name: source.name },
            target,
            level: 'comment',
          })
        }
      }
    }

    return {
      parent: { id: parentFolder.id, name: parentFolder.name },
      direct,
      inherited,
    }
  }
}
