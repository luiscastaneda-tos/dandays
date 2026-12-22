import { Prisma, type PrismaClient } from '../../../generated/prisma/client'
import {
  GRANT_PEOPLE_SELECT,
  indexFolderGrantPeople,
  summarizeOwnFolderAccess,
} from '../../../infra/prisma-access-summary'
import { findFolderAutoCovers } from '../../../infra/prisma-folder-covers'
import type {
  CreateFolderParams,
  FoldersRepository,
  ListCoverOptionsParams,
  ListFolderChildrenParams,
  SetFolderCoverParams,
  StoredListCoverOptionsResult,
  UpdateFolderParams,
} from '../folders.repository'
import type {
  CreateFolderOutcome,
  FolderOwnerSummary,
  RemoveFolderOutcome,
  SetFolderCoverOutcome,
  StoredCoverMedia,
  StoredFolderAccessSummary,
  StoredFolderItem,
  UpdateFolderOutcome,
} from '../folders.service'

interface FolderNodeLite {
  readonly id: string
  readonly parentId: string | null
  readonly inheritsAccess: boolean
}

function collectDescendants(rootId: string, allFolders: readonly FolderNodeLite[]): Set<string> {
  const childrenByParent = new Map<string, string[]>()
  for (const folder of allFolders) {
    if (folder.parentId !== null) {
      const list = childrenByParent.get(folder.parentId) ?? []
      list.push(folder.id)
      childrenByParent.set(folder.parentId, list)
    }
  }
  const visited = new Set<string>([rootId])
  const queue = [rootId]
  while (queue.length > 0) {
    const current = queue.shift()
    if (current === undefined) {
      break
    }
    for (const childId of childrenByParent.get(current) ?? []) {
      if (!visited.has(childId)) {
        visited.add(childId)
        queue.push(childId)
      }
    }
  }
  return visited
}

function depthFromRoot(folderId: string, byId: ReadonlyMap<string, FolderNodeLite>): number {
  let depth = 0
  let cursor: string | null = folderId
  const seen = new Set<string>()
  while (cursor !== null && !seen.has(cursor)) {
    seen.add(cursor)
    depth += 1
    cursor = byId.get(cursor)?.parentId ?? null
  }
  return depth
}

function subtreeMaxHeight(rootId: string, allFolders: readonly FolderNodeLite[]): number {
  const childrenByParent = new Map<string, string[]>()
  for (const folder of allFolders) {
    if (folder.parentId !== null) {
      const list = childrenByParent.get(folder.parentId) ?? []
      list.push(folder.id)
      childrenByParent.set(folder.parentId, list)
    }
  }
  const visit = (id: string, depth: number): number => {
    const children = childrenByParent.get(id) ?? []
    if (children.length === 0 || depth > 20) {
      return 1
    }
    let best = 1
    for (const childId of children) {
      best = Math.max(best, 1 + visit(childId, depth + 1))
    }
    return best
  }
  return visit(rootId, 0)
}

function collectAncestorIds(folderId: string, byId: ReadonlyMap<string, FolderNodeLite>): string[] {
  const ancestors: string[] = []
  let cursor = byId.get(folderId)?.parentId ?? null
  const seen = new Set<string>([folderId])
  while (cursor !== null && !seen.has(cursor)) {
    seen.add(cursor)
    ancestors.push(cursor)
    cursor = byId.get(cursor)?.parentId ?? null
  }
  return ancestors
}

export class PrismaFoldersRepository implements FoldersRepository {
  constructor(private readonly prisma: PrismaClient) {}

  async listChildren(params: ListFolderChildrenParams): Promise<readonly StoredFolderItem[]> {
    const rows = await this.prisma.folder.findMany({
      where: { accountId: params.accountId, parentId: params.parentId },
      take: params.limit,
      select: {
        id: true,
        name: true,
        parentId: true,
        inheritsAccess: true,
        coverMediaId: true,
        coverStorageKey: true,
        createdAt: true,
        updatedAt: true,
        coverMedia: {
          select: { id: true, storageKey: true, kind: true, status: true },
        },
        _count: {
          select: {
            children: true,
            memories: true,
          },
        },
      },
    })
    let visibleRows = rows
    if (!params.includeOwnerAccess) {
      const person = await this.prisma.person.findFirst({
        where: { accountId: params.accountId, linkedUserId: params.viewerUserId },
        select: { id: true, tags: { select: { tagId: true } } },
      })
      const tagIds = person?.tags.map((entry) => entry.tagId) ?? []
      const nonInheritingIds = rows.filter((row) => !row.inheritsAccess).map((row) => row.id)
      const directGrantedIds =
        person === null || nonInheritingIds.length === 0
          ? new Set<string>()
          : new Set(
              (
                await this.prisma.accessGrant.findMany({
                  where: {
                    accountId: params.accountId,
                    folderId: { in: nonInheritingIds },
                    OR: [
                      { personId: person.id },
                      ...(tagIds.length > 0 ? [{ tagId: { in: tagIds } }] : []),
                    ],
                  },
                  select: { folderId: true },
                })
              ).flatMap((grant) => (grant.folderId === null ? [] : [grant.folderId])),
            )
      visibleRows = rows.filter((row) => row.inheritsAccess || directGrantedIds.has(row.id))
    }
    const sorted = [...visibleRows].sort((left, right) =>
      left.name.localeCompare(right.name, 'es', { sensitivity: 'base' }),
    )
    return this.hydrateFolders(
      params.accountId,
      sorted,
      params.includeOwnerAccess,
      this.prisma,
      params.includeOwnerAccess ? undefined : params.viewerUserId,
    )
  }

  async findById(
    folderId: string,
    includeOwnerAccess: boolean,
    viewerUserId?: string,
  ): Promise<StoredFolderItem | null> {
    const row = await this.prisma.folder.findUnique({
      where: { id: folderId },
      select: {
        id: true,
        accountId: true,
        name: true,
        parentId: true,
        inheritsAccess: true,
        coverMediaId: true,
        coverStorageKey: true,
        createdAt: true,
        updatedAt: true,
        coverMedia: {
          select: { id: true, storageKey: true, kind: true, status: true },
        },
        _count: {
          select: {
            children: true,
            memories: true,
          },
        },
      },
    })
    if (row === null) {
      return null
    }
    const [hydrated] = await this.hydrateFolders(
      row.accountId,
      [row],
      includeOwnerAccess,
      this.prisma,
      includeOwnerAccess ? undefined : viewerUserId,
    )
    return hydrated ?? null
  }

  async findAccountOwner(accountId: string): Promise<FolderOwnerSummary | null> {
    const member = await this.prisma.accountMember.findFirst({
      where: { accountId, role: 'owner' },
      orderBy: { createdAt: 'asc' },
      select: {
        user: { select: { id: true, displayName: true } },
      },
    })
    return member === null ? null : { userId: member.user.id, displayName: member.user.displayName }
  }

  async create(params: CreateFolderParams): Promise<CreateFolderOutcome> {
    return this.prisma.$transaction(async (tx): Promise<CreateFolderOutcome> => {
      if (params.parentId !== null) {
        const allFolders = await tx.folder.findMany({
          where: { accountId: params.accountId },
          select: { id: true, parentId: true, inheritsAccess: true },
        })
        const byId = new Map(allFolders.map((folder) => [folder.id, folder]))
        if (!byId.has(params.parentId)) {
          return { status: 'parent_not_found' }
        }
        const parentDepth = depthFromRoot(params.parentId, byId)
        if (parentDepth + 1 > params.maxDepth) {
          return { status: 'too_deep' }
        }
      }
      const created = await tx.folder.create({
        data: {
          accountId: params.accountId,
          parentId: params.parentId,
          name: params.name,
        },
        select: {
          id: true,
          name: true,
          parentId: true,
          inheritsAccess: true,
          coverMediaId: true,
          coverStorageKey: true,
          createdAt: true,
          updatedAt: true,
          coverMedia: {
            select: { id: true, storageKey: true, kind: true, status: true },
          },
          _count: {
            select: { children: true, memories: true },
          },
        },
      })
      const [hydrated] = await this.hydrateFolders(params.accountId, [created], true, tx)
      if (hydrated === undefined) {
        throw new Error('Created folder could not be hydrated.')
      }
      return { status: 'created', folder: hydrated }
    })
  }

  async update(params: UpdateFolderParams): Promise<UpdateFolderOutcome> {
    return this.prisma.$transaction(async (tx): Promise<UpdateFolderOutcome> => {
      const allFolders = await tx.folder.findMany({
        where: { accountId: params.accountId },
        select: { id: true, parentId: true, inheritsAccess: true },
      })
      const byId = new Map(allFolders.map((folder) => [folder.id, folder]))
      const current = byId.get(params.folderId)
      if (current === undefined) {
        return { status: 'not_found' }
      }
      const moving = params.parentId !== undefined && params.parentId !== current.parentId
      let oldAncestors: string[] = []
      let movedSubtreeIds: string[] = []
      if (moving) {
        const descendants = collectDescendants(params.folderId, allFolders)
        if (params.parentId !== null) {
          if (!byId.has(params.parentId)) {
            return { status: 'parent_not_found' }
          }
          if (descendants.has(params.parentId)) {
            return { status: 'invalid_move' }
          }
          const targetDepth = depthFromRoot(params.parentId, byId)
          const height = subtreeMaxHeight(params.folderId, allFolders)
          if (targetDepth + height > params.maxDepth) {
            return { status: 'too_deep' }
          }
        }
        oldAncestors = collectAncestorIds(params.folderId, byId)
        movedSubtreeIds = [...descendants]
      }
      const updated = await tx.folder.update({
        where: { id_accountId: { id: params.folderId, accountId: params.accountId } },
        data: {
          ...(params.name === undefined ? {} : { name: params.name }),
          ...(params.parentId === undefined ? {} : { parentId: params.parentId }),
        },
        select: {
          id: true,
          name: true,
          parentId: true,
          inheritsAccess: true,
          coverMediaId: true,
          coverStorageKey: true,
          createdAt: true,
          updatedAt: true,
          coverMedia: {
            select: { id: true, storageKey: true, kind: true, status: true },
          },
          _count: {
            select: { children: true, memories: true },
          },
        },
      })
      if (moving && oldAncestors.length > 0 && movedSubtreeIds.length > 0) {
        await tx.folder.updateMany({
          where: {
            accountId: params.accountId,
            id: { in: oldAncestors },
            coverMedia: {
              memory: {
                folderId: { in: movedSubtreeIds },
              },
            },
          },
          data: { coverMediaId: null },
        })
      }
      const [hydrated] = await this.hydrateFolders(params.accountId, [updated], true, tx)
      if (hydrated === undefined) {
        throw new Error('Updated folder could not be hydrated.')
      }
      return { status: 'updated', folder: hydrated }
    })
  }

  async remove(accountId: string, folderId: string): Promise<RemoveFolderOutcome> {
    return this.prisma.$transaction(async (tx): Promise<RemoveFolderOutcome> => {
      const existing = await tx.folder.findUnique({
        where: { id_accountId: { id: folderId, accountId } },
        select: {
          id: true,
          coverStorageKey: true,
          _count: { select: { children: true, memories: true } },
        },
      })
      if (existing === null) {
        return { status: 'not_found' }
      }
      if (existing._count.children > 0 || existing._count.memories > 0) {
        return {
          status: 'not_empty',
          folderCount: existing._count.children,
          memoryCount: existing._count.memories,
        }
      }
      await tx.folder.delete({
        where: { id_accountId: { id: folderId, accountId } },
      })
      return { status: 'deleted', coverStorageKey: existing.coverStorageKey }
    })
  }

  async setCover(params: SetFolderCoverParams): Promise<SetFolderCoverOutcome> {
    return this.prisma.$transaction(async (tx): Promise<SetFolderCoverOutcome> => {
      const folder = await tx.folder.findUnique({
        where: { id_accountId: { id: params.folderId, accountId: params.accountId } },
        select: { id: true, coverStorageKey: true },
      })
      if (folder === null) {
        return { status: 'not_found' }
      }
      if (params.mediaId !== null && params.storageKey !== null) {
        return { status: 'invalid_cover' }
      }
      if (params.storageKey !== null) {
        await tx.folder.update({
          where: { id_accountId: { id: params.folderId, accountId: params.accountId } },
          data: { coverStorageKey: params.storageKey, coverMediaId: null },
        })
        return {
          status: 'updated',
          cover: { mediaId: null, storageKey: params.storageKey, isAuto: false },
          previousCoverStorageKey: folder.coverStorageKey,
        }
      }
      if (params.mediaId !== null) {
        const media = await tx.media.findUnique({
          where: { id: params.mediaId },
          select: {
            id: true,
            kind: true,
            status: true,
            storageKey: true,
            memory: { select: { folderId: true, accountId: true } },
          },
        })
        if (
          media?.kind !== 'photo' ||
          media.status !== 'ready' ||
          media.memory.accountId !== params.accountId ||
          !params.inheritingFolderIds.includes(media.memory.folderId)
        ) {
          return { status: 'invalid_cover' }
        }
        await tx.folder.update({
          where: { id_accountId: { id: params.folderId, accountId: params.accountId } },
          data: { coverMediaId: media.id, coverStorageKey: null },
        })
        return {
          status: 'updated',
          cover: { mediaId: media.id, storageKey: media.storageKey, isAuto: false },
          previousCoverStorageKey: folder.coverStorageKey,
        }
      }
      await tx.folder.update({
        where: { id_accountId: { id: params.folderId, accountId: params.accountId } },
        data: { coverMediaId: null, coverStorageKey: null },
      })
      const autoCovers = await findFolderAutoCovers(tx, [params.folderId])
      return {
        status: 'updated',
        cover: autoCovers.get(params.folderId) ?? null,
        previousCoverStorageKey: folder.coverStorageKey,
      }
    })
  }

  async listCoverOptions(params: ListCoverOptionsParams): Promise<StoredListCoverOptionsResult> {
    if (params.inheritingFolderIds.length === 0) {
      return { items: [], nextCursor: null }
    }
    const rows = await this.prisma.media.findMany({
      where: {
        kind: 'photo',
        status: 'ready',
        memory: { folderId: { in: [...params.inheritingFolderIds] } },
      },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      ...(params.cursor === undefined ? {} : { cursor: { id: params.cursor }, skip: 1 }),
      take: params.limit + 1,
      select: {
        id: true,
        memoryId: true,
        storageKey: true,
        createdAt: true,
        memory: { select: { title: true } },
      },
    })
    const hasMore = rows.length > params.limit
    const pageRows = hasMore ? rows.slice(0, params.limit) : rows
    return {
      items: pageRows.map((row) => ({
        mediaId: row.id,
        memoryId: row.memoryId,
        memoryTitle: row.memory.title,
        storageKey: row.storageKey,
        createdAt: row.createdAt.toISOString(),
      })),
      nextCursor: hasMore ? (pageRows.at(-1)?.id ?? null) : null,
    }
  }

  private async hydrateFolders(
    accountId: string,
    rows: readonly {
      id: string
      name: string
      parentId: string | null
      inheritsAccess: boolean
      coverMediaId: string | null
      coverStorageKey: string | null
      createdAt: Date
      updatedAt: Date
      coverMedia: {
        id: string
        storageKey: string
        kind: 'photo' | 'audio' | 'video'
        status: 'pending' | 'ready'
      } | null
      _count: { children: number; memories: number }
    }[],
    includeOwnerAccess: boolean,
    db: PrismaClient | Prisma.TransactionClient = this.prisma,
    viewerUserId?: string,
  ): Promise<readonly StoredFolderItem[]> {
    if (rows.length === 0) {
      return []
    }
    const rowIds = rows.map((row) => row.id)
    const foldersNeedingAutoCover = rows
      .filter(
        (row) =>
          row.coverStorageKey === null &&
          (row.coverMedia?.kind !== 'photo' || row.coverMedia.status !== 'ready'),
      )
      .map((row) => row.id)
    const [autoCovers, accessByFolderId, visibleChildCounts] = await Promise.all([
      findFolderAutoCovers(db, foldersNeedingAutoCover),
      includeOwnerAccess
        ? this.computeOwnerAccessSummaries(accountId, rowIds, db)
        : Promise.resolve(new Map<string, StoredFolderAccessSummary>()),
      !includeOwnerAccess && viewerUserId !== undefined
        ? this.countVisibleChildrenForViewer(accountId, rowIds, viewerUserId, db)
        : Promise.resolve(null),
    ])
    return rows.map((row): StoredFolderItem => {
      const explicitCover: StoredCoverMedia | null =
        row.coverStorageKey !== null
          ? { mediaId: null, storageKey: row.coverStorageKey, isAuto: false }
          : row.coverMedia?.kind === 'photo' && row.coverMedia.status === 'ready'
            ? { mediaId: row.coverMedia.id, storageKey: row.coverMedia.storageKey, isAuto: false }
            : null
      return {
        id: row.id,
        name: row.name,
        parentId: row.parentId,
        memoryCount: row._count.memories,
        folderCount: visibleChildCounts?.get(row.id) ?? row._count.children,
        cover: explicitCover ?? autoCovers.get(row.id) ?? null,
        access: includeOwnerAccess ? (accessByFolderId.get(row.id) ?? null) : null,
        createdAt: row.createdAt.toISOString(),
        updatedAt: row.updatedAt.toISOString(),
      }
    })
  }

  private async countVisibleChildrenForViewer(
    accountId: string,
    parentIds: readonly string[],
    viewerUserId: string,
    db: PrismaClient | Prisma.TransactionClient,
  ): Promise<ReadonlyMap<string, number>> {
    const [children, person] = await Promise.all([
      db.folder.findMany({
        where: { accountId, parentId: { in: [...parentIds] } },
        select: { id: true, parentId: true, inheritsAccess: true },
      }),
      db.person.findFirst({
        where: { accountId, linkedUserId: viewerUserId },
        select: { id: true, tags: { select: { tagId: true } } },
      }),
    ])
    const nonInheritingIds = children
      .filter((child) => !child.inheritsAccess)
      .map((child) => child.id)
    const tagIds = person?.tags.map((entry) => entry.tagId) ?? []
    const directGrantedIds =
      person === null || nonInheritingIds.length === 0
        ? new Set<string>()
        : new Set(
            (
              await db.accessGrant.findMany({
                where: {
                  accountId,
                  folderId: { in: nonInheritingIds },
                  OR: [
                    { personId: person.id },
                    ...(tagIds.length > 0 ? [{ tagId: { in: tagIds } }] : []),
                  ],
                },
                select: { folderId: true },
              })
            ).flatMap((grant) => (grant.folderId === null ? [] : [grant.folderId])),
          )
    const counts = new Map<string, number>(parentIds.map((id) => [id, 0]))
    for (const child of children) {
      if (child.parentId !== null && (child.inheritsAccess || directGrantedIds.has(child.id))) {
        counts.set(child.parentId, (counts.get(child.parentId) ?? 0) + 1)
      }
    }
    return counts
  }

  private async computeOwnerAccessSummaries(
    accountId: string,
    folderIds: readonly string[],
    db: PrismaClient | Prisma.TransactionClient,
  ): Promise<ReadonlyMap<string, StoredFolderAccessSummary>> {
    const [allFolders, grants] = await Promise.all([
      db.folder.findMany({
        where: { accountId },
        select: { id: true, parentId: true, inheritsAccess: true },
      }),
      db.accessGrant.findMany({
        where: { accountId, folderId: { not: null } },
        select: {
          folderId: true,
          ...GRANT_PEOPLE_SELECT,
        },
      }),
    ])
    const folderById = new Map(allFolders.map((folder) => [folder.id, folder]))
    const grantsByFolder = indexFolderGrantPeople(grants)
    return summarizeOwnFolderAccess(folderIds, folderById, grantsByFolder)
  }
}
