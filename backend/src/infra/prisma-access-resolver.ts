import type { PrismaClient } from '../generated/prisma/client'
import {
  evaluateFolderAccess,
  evaluateMemoryAccess,
  extractInheritingChain,
  type FolderChainNode,
  type ResolvedAccess,
} from '../shared/access/access-policy'
import type { AccessResolver } from '../shared/access/access-resolver'

interface RawFolderChainRow {
  readonly id: string
  readonly name: string
  readonly parent_id: string | null
  readonly inherits_access: boolean
  readonly depth: number
}

interface RawSubtreeRow {
  readonly id: string
}

export class PrismaAccessResolver implements AccessResolver {
  constructor(private readonly prisma: PrismaClient) {}

  async resolveFolder(userId: string, folderId: string): Promise<ResolvedAccess | null> {
    const folder = await this.prisma.folder.findUnique({
      where: { id: folderId },
      select: { id: true, accountId: true },
    })
    if (folder === null) {
      return null
    }
    const [leafToRootChain, membership] = await Promise.all([
      this.getLeafToRootChain(folder.id),
      this.prisma.accountMember.findUnique({
        where: { accountId_userId: { accountId: folder.accountId, userId } },
        select: { role: true },
      }),
    ])
    if (membership !== null) {
      return evaluateFolderAccess({
        accountId: folder.accountId,
        isOwner: true,
        leafToRootChain,
        matchingFolderGrantIds: new Set(),
      })
    }
    const matchingFolderGrantIds = await this.findMatchingFolderGrants(
      userId,
      folder.accountId,
      leafToRootChain,
    )
    return evaluateFolderAccess({
      accountId: folder.accountId,
      isOwner: false,
      leafToRootChain,
      matchingFolderGrantIds,
    })
  }

  async resolveMemory(userId: string, memoryId: string): Promise<ResolvedAccess | null> {
    const memory = await this.prisma.memory.findUnique({
      where: { id: memoryId },
      select: { id: true, accountId: true, folderId: true, viewMode: true, uploadMode: true },
    })
    if (memory === null) {
      return null
    }
    const [leafToRootChain, membership] = await Promise.all([
      this.getLeafToRootChain(memory.folderId),
      this.prisma.accountMember.findUnique({
        where: { accountId_userId: { accountId: memory.accountId, userId } },
        select: { role: true },
      }),
    ])
    if (membership !== null) {
      return evaluateMemoryAccess({
        accountId: memory.accountId,
        isOwner: true,
        leafToRootChain,
        matchingFolderGrantIds: new Set(),
        directMemoryGrants: [],
      })
    }
    const guest = await this.findGuestIdentity(userId, memory.accountId)
    if (guest === null) {
      return null
    }
    const effectiveFolderIds = extractInheritingChain(leafToRootChain).map((node) => node.id)
    const targetOr = [
      { personId: guest.personId },
      ...(guest.tagIds.length > 0 ? [{ tagId: { in: guest.tagIds } }] : []),
    ]
    const [folderGrants, memoryGrants] = await Promise.all([
      effectiveFolderIds.length === 0
        ? Promise.resolve([])
        : this.prisma.accessGrant.findMany({
            where: {
              accountId: memory.accountId,
              folderId: { in: effectiveFolderIds },
              OR: targetOr,
            },
            select: { folderId: true },
          }),
      this.prisma.accessGrant.findMany({
        where: {
          accountId: memory.accountId,
          memoryId: memory.id,
          OR: targetOr,
        },
        select: { level: true },
      }),
    ])
    const matchingFolderGrantIds = new Set(
      folderGrants.flatMap((grant) => (grant.folderId === null ? [] : [grant.folderId])),
    )
    const folderAccess = evaluateFolderAccess({
      accountId: memory.accountId,
      isOwner: false,
      leafToRootChain,
      matchingFolderGrantIds,
    })
    const canUpload =
      memory.uploadMode === 'contacts' ||
      (memory.uploadMode === 'selected' &&
        memoryGrants.some((grant) => grant.level === 'contribute'))
    if (canUpload) {
      return {
        role: 'contribute',
        accountId: memory.accountId,
        highestAccessibleFolderId: folderAccess?.highestAccessibleFolderId ?? null,
      }
    }
    const canView =
      (memory.viewMode === 'inherit' && (folderAccess !== null || memoryGrants.length > 0)) ||
      memory.viewMode === 'contacts' ||
      (memory.viewMode === 'selected' && memoryGrants.length > 0)
    if (!canView) {
      return null
    }
    return {
      role: 'comment',
      accountId: memory.accountId,
      highestAccessibleFolderId: folderAccess?.highestAccessibleFolderId ?? null,
    }
  }

  async getFolderChainRootToLeaf(folderId: string): Promise<readonly FolderChainNode[]> {
    const leafToRoot = await this.getLeafToRootChain(folderId)
    return [...leafToRoot].reverse()
  }

  async getInheritingSubtreeFolderIds(folderId: string): Promise<readonly string[]> {
    const rows = await this.prisma.$queryRaw<RawSubtreeRow[]>`
      WITH RECURSIVE subtree AS (
        SELECT id, inherits_access, 0 AS depth
        FROM folders
        WHERE id = ${folderId}::uuid
        UNION ALL
        SELECT f.id, f.inherits_access, s.depth + 1
        FROM folders f
        INNER JOIN subtree s ON f.parent_id = s.id
        WHERE f.inherits_access = true AND s.depth < 20
      )
      SELECT id FROM subtree
    `
    return rows.map((row) => row.id)
  }

  private async getLeafToRootChain(folderId: string): Promise<readonly FolderChainNode[]> {
    const rows = await this.prisma.$queryRaw<RawFolderChainRow[]>`
      WITH RECURSIVE ancestors AS (
        SELECT id, name, parent_id, inherits_access, 0 AS depth
        FROM folders
        WHERE id = ${folderId}::uuid
        UNION ALL
        SELECT f.id, f.name, f.parent_id, f.inherits_access, a.depth + 1
        FROM folders f
        INNER JOIN ancestors a ON a.parent_id = f.id
        WHERE a.depth < 20
      )
      SELECT id, name, parent_id, inherits_access, depth
      FROM ancestors
      ORDER BY depth ASC
    `
    return rows.map((row) => ({
      id: row.id,
      name: row.name,
      parentId: row.parent_id,
      inheritsAccess: row.inherits_access,
    }))
  }

  private async findGuestIdentity(
    userId: string,
    accountId: string,
  ): Promise<{ readonly personId: string; readonly tagIds: string[] } | null> {
    const person = await this.prisma.person.findFirst({
      where: { accountId, linkedUserId: userId },
      select: {
        id: true,
        tags: { select: { tagId: true } },
      },
    })
    if (person === null) {
      return null
    }
    return {
      personId: person.id,
      tagIds: person.tags.map((entry) => entry.tagId),
    }
  }

  private async findMatchingFolderGrants(
    userId: string,
    accountId: string,
    leafToRootChain: readonly FolderChainNode[],
  ): Promise<ReadonlySet<string>> {
    const guest = await this.findGuestIdentity(userId, accountId)
    if (guest === null) {
      return new Set()
    }
    const effectiveFolderIds = extractInheritingChain(leafToRootChain).map((node) => node.id)
    if (effectiveFolderIds.length === 0) {
      return new Set()
    }
    const grants = await this.prisma.accessGrant.findMany({
      where: {
        accountId,
        folderId: { in: effectiveFolderIds },
        OR: [
          { personId: guest.personId },
          ...(guest.tagIds.length > 0 ? [{ tagId: { in: guest.tagIds } }] : []),
        ],
      },
      select: { folderId: true },
    })
    return new Set(grants.flatMap((grant) => (grant.folderId === null ? [] : [grant.folderId])))
  }
}
