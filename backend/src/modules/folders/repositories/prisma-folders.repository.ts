import { Prisma, type PrismaClient } from '../../../generated/prisma/client'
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
  FolderAccessMode,
  FolderOwnerSummary,
  RemoveFolderOutcome,
  SetFolderCoverOutcome,
  StoredAccessPreviewPerson,
  StoredCoverMedia,
  StoredFolderAccessSummary,
  StoredFolderItem,
  UpdateFolderOutcome,
} from '../folders.service'

interface AutoCoverRow {
  readonly root_id: string
  readonly media_id: string
  readonly storage_key: string
}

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
    return this.hydrateFolders(params.accountId, sorted, params.includeOwnerAccess)
  }

  async findById(folderId: string, includeOwnerAccess: boolean): Promise<StoredFolderItem | null> {
    const row = await this.prisma.folder.findUnique({
      where: { id: folderId },
      select: {
        id: true,
        accountId: true,
        name: true,
        parentId: true,
        inheritsAccess: true,
        coverMediaId: true,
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
    const [hydrated] = await this.hydrateFolders(row.accountId, [row], includeOwnerAccess)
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
      return { status: 'deleted' }
    })
  }

  async setCover(params: SetFolderCoverParams): Promise<SetFolderCoverOutcome> {
    return this.prisma.$transaction(async (tx): Promise<SetFolderCoverOutcome> => {
      const folder = await tx.folder.findUnique({
        where: { id_accountId: { id: params.folderId, accountId: params.accountId } },
        select: { id: true },
      })
      if (folder === null) {
        return { status: 'not_found' }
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
          data: { coverMediaId: media.id },
        })
        return {
          status: 'updated',
          cover: { mediaId: media.id, storageKey: media.storageKey, isAuto: false },
        }
      }
      await tx.folder.update({
        where: { id_accountId: { id: params.folderId, accountId: params.accountId } },
        data: { coverMediaId: null },
      })
      const autoCovers = await this.findAutoCovers([params.folderId], tx)
      return { status: 'updated', cover: autoCovers.get(params.folderId) ?? null }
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
  ): Promise<readonly StoredFolderItem[]> {
    if (rows.length === 0) {
      return []
    }
    const foldersNeedingAutoCover = rows
      .filter((row) => row.coverMedia?.kind !== 'photo' || row.coverMedia.status !== 'ready')
      .map((row) => row.id)
    const [autoCovers, accessByFolderId] = await Promise.all([
      this.findAutoCovers(foldersNeedingAutoCover, db),
      includeOwnerAccess
        ? this.computeOwnerAccessSummaries(
            accountId,
            rows.map((row) => row.id),
            db,
          )
        : Promise.resolve(new Map<string, StoredFolderAccessSummary>()),
    ])
    return rows.map((row): StoredFolderItem => {
      const explicitCover =
        row.coverMedia?.kind === 'photo' && row.coverMedia.status === 'ready'
          ? { mediaId: row.coverMedia.id, storageKey: row.coverMedia.storageKey, isAuto: false }
          : null
      return {
        id: row.id,
        name: row.name,
        parentId: row.parentId,
        memoryCount: row._count.memories,
        folderCount: row._count.children,
        cover: explicitCover ?? autoCovers.get(row.id) ?? null,
        access: includeOwnerAccess ? (accessByFolderId.get(row.id) ?? null) : null,
        createdAt: row.createdAt.toISOString(),
        updatedAt: row.updatedAt.toISOString(),
      }
    })
  }

  private async findAutoCovers(
    folderIds: readonly string[],
    db: PrismaClient | Prisma.TransactionClient = this.prisma,
  ): Promise<ReadonlyMap<string, StoredCoverMedia>> {
    if (folderIds.length === 0) {
      return new Map()
    }
    const rows = await db.$queryRaw<AutoCoverRow[]>`
      WITH RECURSIVE subtree AS (
        SELECT id AS root_id, id AS folder_id, 0 AS depth
        FROM folders
        WHERE id IN (${Prisma.join(folderIds.map((id) => Prisma.sql`${id}::uuid`))})
        UNION ALL
        SELECT s.root_id, f.id AS folder_id, s.depth + 1
        FROM folders f
        INNER JOIN subtree s ON f.parent_id = s.folder_id
        WHERE f.inherits_access = true AND s.depth < 20
      )
      SELECT DISTINCT ON (s.root_id)
        s.root_id,
        m.id AS media_id,
        m.storage_key
      FROM subtree s
      INNER JOIN memories mem ON mem.folder_id = s.folder_id
      INNER JOIN media m ON m.memory_id = mem.id
      WHERE m.kind = 'photo' AND m.status = 'ready'
      ORDER BY s.root_id, m.created_at DESC, m.id DESC
    `
    return new Map(
      rows.map((row) => [
        row.root_id,
        { mediaId: row.media_id, storageKey: row.storage_key, isAuto: true },
      ]),
    )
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
          person: {
            select: {
              id: true,
              nickname: true,
              avatarPath: true,
              linkedUser: { select: { displayName: true, avatarPath: true } },
            },
          },
          tag: {
            select: {
              persons: {
                select: {
                  person: {
                    select: {
                      id: true,
                      nickname: true,
                      avatarPath: true,
                      linkedUser: { select: { displayName: true, avatarPath: true } },
                    },
                  },
                },
              },
            },
          },
        },
      }),
    ])
    const folderById = new Map(allFolders.map((folder) => [folder.id, folder]))
    const grantsByFolder = new Map<string, Map<string, StoredAccessPreviewPerson>>()
    for (const grant of grants) {
      if (grant.folderId === null) {
        continue
      }
      const bucket =
        grantsByFolder.get(grant.folderId) ?? new Map<string, StoredAccessPreviewPerson>()
      const people =
        grant.person !== null
          ? [grant.person]
          : (grant.tag?.persons.map((entry) => entry.person) ?? [])
      for (const person of people) {
        bucket.set(person.id, {
          displayName: person.nickname ?? person.linkedUser?.displayName ?? '',
          avatarPath: person.avatarPath ?? person.linkedUser?.avatarPath ?? null,
        })
      }
      grantsByFolder.set(grant.folderId, bucket)
    }
    const result = new Map<string, StoredFolderAccessSummary>()
    for (const folderId of folderIds) {
      const folder = folderById.get(folderId)
      if (folder === undefined) {
        continue
      }
      const directPeople = grantsByFolder.get(folderId)
      const combined = new Map<string, StoredAccessPreviewPerson>(directPeople ?? [])
      const hasDirect = (directPeople?.size ?? 0) > 0
      let hasInherited = false
      if (folder.inheritsAccess) {
        let cursor = folder.parentId
        const seen = new Set<string>([folderId])
        while (cursor !== null && !seen.has(cursor)) {
          seen.add(cursor)
          const ancestor = folderById.get(cursor)
          if (ancestor === undefined) {
            break
          }
          const ancestorPeople = grantsByFolder.get(ancestor.id)
          if (ancestorPeople !== undefined && ancestorPeople.size > 0) {
            hasInherited = true
            for (const [personId, preview] of ancestorPeople) {
              if (!combined.has(personId)) {
                combined.set(personId, preview)
              }
            }
          }
          if (!ancestor.inheritsAccess) {
            break
          }
          cursor = ancestor.parentId
        }
      }
      const mode: FolderAccessMode = hasDirect ? 'shared' : hasInherited ? 'inherited' : 'private'
      const allPeople = [...combined.values()]
      result.set(folderId, {
        mode,
        inheritsAccess: folder.inheritsAccess,
        peopleCount: allPeople.length,
        preview: allPeople.slice(0, 3),
      })
    }
    return result
  }
}
