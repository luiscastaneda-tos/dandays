import type { PrismaClient } from '../../../generated/prisma/client'
import type { SharedRepository } from '../shared.repository'
import type {
  StoredSharedByOwnerResult,
  StoredSharedCover,
  StoredSharedGroupsResult,
  StoredSharedItem,
  StoredSharedOwner,
  StoredSharedOwnerGroup,
} from '../shared.service'

const PREVIEW_ITEMS_PER_GROUP = 4

interface ComputedAccountShare {
  readonly accountId: string
  readonly owner: StoredSharedOwner
  readonly lastActivityMs: number
  readonly topFolderIds: readonly string[]
  readonly directMemories: readonly {
    readonly memoryId: string
    readonly level: 'comment' | 'contribute'
    readonly sortMs: number
  }[]
  readonly folderSortMs: ReadonlyMap<string, number>
}

function formatDateOnly(date: Date | null): string | null {
  return date === null ? null : date.toISOString().slice(0, 10)
}

export class PrismaSharedRepository implements SharedRepository {
  constructor(private readonly prisma: PrismaClient) {}

  async listGroups(params: {
    readonly viewerUserId: string
    readonly viewerAccountId: string
    readonly limit: number
    readonly cursor?: string | undefined
  }): Promise<StoredSharedGroupsResult> {
    const accounts = await this.computeAllSharedAccounts(
      params.viewerUserId,
      params.viewerAccountId,
    )
    let startIndex = 0
    if (params.cursor !== undefined) {
      const idx = accounts.findIndex((entry) => entry.owner.userId === params.cursor)
      if (idx >= 0) {
        startIndex = idx + 1
      }
    }
    const slice = accounts.slice(startIndex, startIndex + params.limit + 1)
    const hasMore = slice.length > params.limit
    const page = hasMore ? slice.slice(0, params.limit) : slice
    const nextCursor = hasMore ? (page.at(-1)?.owner.userId ?? null) : null

    const groups: StoredSharedOwnerGroup[] = await Promise.all(
      page.map(async (entry) => {
        const items = await this.hydrateEntries(entry, PREVIEW_ITEMS_PER_GROUP)
        return {
          owner: entry.owner,
          folderCount: entry.topFolderIds.length,
          memoryCount: entry.directMemories.length,
          items: items.items,
        }
      }),
    )
    return { groups, nextCursor }
  }

  async listByOwner(params: {
    readonly viewerUserId: string
    readonly viewerAccountId: string
    readonly ownerUserId: string
    readonly limit: number
    readonly cursor?: string | undefined
  }): Promise<StoredSharedByOwnerResult | null> {
    const accounts = await this.computeAllSharedAccounts(
      params.viewerUserId,
      params.viewerAccountId,
      params.ownerUserId,
    )
    const entry = accounts[0]
    if (entry === undefined) {
      return null
    }
    const hydrated = await this.hydrateEntries(entry, params.limit, params.cursor)
    return {
      owner: entry.owner,
      folderCount: entry.topFolderIds.length,
      memoryCount: entry.directMemories.length,
      items: hydrated.items,
      nextCursor: hydrated.nextCursor,
    }
  }

  private async computeAllSharedAccounts(
    viewerUserId: string,
    viewerAccountId: string,
    onlyOwnerUserId?: string,
  ): Promise<ComputedAccountShare[]> {
    const linkedPersons = await this.prisma.person.findMany({
      where: {
        linkedUserId: viewerUserId,
        accountId: { not: viewerAccountId },
        ...(onlyOwnerUserId === undefined
          ? {}
          : { account: { members: { some: { userId: onlyOwnerUserId, role: 'owner' } } } }),
      },
      select: {
        id: true,
        accountId: true,
        tags: { select: { tagId: true } },
        account: {
          select: {
            members: {
              where: { role: 'owner' },
              orderBy: { createdAt: 'asc' },
              take: 1,
              select: {
                user: {
                  select: { id: true, displayName: true, username: true, avatarPath: true },
                },
              },
            },
          },
        },
      },
    })
    if (linkedPersons.length === 0) {
      return []
    }

    const ownerUserIds = linkedPersons
      .map((person) => person.account.members[0]?.user.id)
      .filter((id): id is string => id !== undefined)

    const myLabels = await this.prisma.person.findMany({
      where: { accountId: viewerAccountId, linkedUserId: { in: ownerUserIds } },
      select: { linkedUserId: true, relationship: true, nickname: true },
    })
    const labelByUserId = new Map<string, string | null>()
    for (const row of myLabels) {
      if (row.linkedUserId !== null) {
        labelByUserId.set(row.linkedUserId, row.relationship ?? row.nickname ?? null)
      }
    }

    const results: ComputedAccountShare[] = []
    for (const person of linkedPersons) {
      const ownerUser = person.account.members[0]?.user
      if (ownerUser === undefined) {
        continue
      }
      const tagIds = person.tags.map((entry) => entry.tagId)
      const grants = await this.prisma.accessGrant.findMany({
        where: {
          accountId: person.accountId,
          OR: [{ personId: person.id }, ...(tagIds.length > 0 ? [{ tagId: { in: tagIds } }] : [])],
        },
        select: {
          folderId: true,
          memoryId: true,
          level: true,
          createdAt: true,
          memory: { select: { id: true, folderId: true, createdAt: true } },
        },
      })
      if (grants.length === 0) {
        continue
      }

      const grantedFolderIds = new Set<string>()
      const folderSortMs = new Map<string, number>()
      const directMemoryMap = new Map<
        string,
        { folderId: string; level: 'comment' | 'contribute'; sortMs: number }
      >()
      let lastActivityMs = 0

      for (const grant of grants) {
        const ms = grant.createdAt.getTime()
        if (ms > lastActivityMs) {
          lastActivityMs = ms
        }
        if (grant.folderId !== null) {
          grantedFolderIds.add(grant.folderId)
          const existingMs = folderSortMs.get(grant.folderId) ?? 0
          if (ms > existingMs) {
            folderSortMs.set(grant.folderId, ms)
          }
        }
        if (grant.memoryId !== null && grant.memory !== null) {
          const existing = directMemoryMap.get(grant.memoryId)
          const memMs = Math.max(ms, grant.memory.createdAt.getTime())
          if (memMs > lastActivityMs) {
            lastActivityMs = memMs
          }
          if (existing === undefined) {
            directMemoryMap.set(grant.memoryId, {
              folderId: grant.memory.folderId,
              level: grant.level,
              sortMs: memMs,
            })
          } else {
            directMemoryMap.set(grant.memoryId, {
              folderId: existing.folderId,
              level:
                existing.level === 'contribute' || grant.level === 'contribute'
                  ? 'contribute'
                  : 'comment',
              sortMs: Math.max(existing.sortMs, memMs),
            })
          }
        }
      }

      const allFolders = await this.prisma.folder.findMany({
        where: { accountId: person.accountId },
        select: { id: true, parentId: true, inheritsAccess: true },
      })
      const folderById = new Map(allFolders.map((folder) => [folder.id, folder]))
      const childrenByParent = new Map<string, { id: string; inheritsAccess: boolean }[]>()
      for (const folder of allFolders) {
        if (folder.parentId !== null) {
          const list = childrenByParent.get(folder.parentId) ?? []
          list.push({ id: folder.id, inheritsAccess: folder.inheritsAccess })
          childrenByParent.set(folder.parentId, list)
        }
      }

      const allAccessibleFolders = new Set<string>(grantedFolderIds)
      const queue = [...grantedFolderIds]
      let queueIndex = 0
      while (queueIndex < queue.length) {
        const current = queue[queueIndex]
        queueIndex += 1
        if (current === undefined) {
          continue
        }
        for (const child of childrenByParent.get(current) ?? []) {
          if (child.inheritsAccess && !allAccessibleFolders.has(child.id)) {
            allAccessibleFolders.add(child.id)
            queue.push(child.id)
          }
        }
      }

      const topFolderIds: string[] = []
      for (const folderId of grantedFolderIds) {
        const node = folderById.get(folderId)
        if (node === undefined) {
          continue
        }
        const coveredByParent =
          node.inheritsAccess && node.parentId !== null && allAccessibleFolders.has(node.parentId)
        if (!coveredByParent) {
          topFolderIds.push(folderId)
        }
      }

      const directMemories: {
        readonly memoryId: string
        readonly level: 'comment' | 'contribute'
        readonly sortMs: number
      }[] = []
      for (const [memoryId, info] of directMemoryMap.entries()) {
        if (!allAccessibleFolders.has(info.folderId)) {
          directMemories.push({
            memoryId,
            level: info.level,
            sortMs: info.sortMs,
          })
        }
      }

      if (topFolderIds.length === 0 && directMemories.length === 0) {
        continue
      }

      results.push({
        accountId: person.accountId,
        owner: {
          userId: ownerUser.id,
          displayName: ownerUser.displayName,
          username: ownerUser.username,
          avatarPath: ownerUser.avatarPath,
          myLabel: labelByUserId.get(ownerUser.id) ?? null,
        },
        lastActivityMs,
        topFolderIds,
        directMemories,
        folderSortMs,
      })
    }

    results.sort((a, b) => {
      if (b.lastActivityMs !== a.lastActivityMs) {
        return b.lastActivityMs - a.lastActivityMs
      }
      return a.owner.userId.localeCompare(b.owner.userId)
    })
    return results
  }

  private async hydrateEntries(
    entry: ComputedAccountShare,
    limit: number,
    cursor?: string,
  ): Promise<{ readonly items: readonly StoredSharedItem[]; readonly nextCursor: string | null }> {
    const merged: {
      readonly cursorKey: string
      readonly type: 'folder' | 'memory'
      readonly id: string
      readonly level: 'comment' | 'contribute'
      readonly sortMs: number
    }[] = [
      ...entry.topFolderIds.map((folderId) => ({
        cursorKey: `f:${folderId}`,
        type: 'folder' as const,
        id: folderId,
        level: 'comment' as const,
        sortMs: entry.folderSortMs.get(folderId) ?? 0,
      })),
      ...entry.directMemories.map((mem) => ({
        cursorKey: `m:${mem.memoryId}`,
        type: 'memory' as const,
        id: mem.memoryId,
        level: mem.level,
        sortMs: mem.sortMs,
      })),
    ]

    merged.sort((a, b) => {
      if (b.sortMs !== a.sortMs) {
        return b.sortMs - a.sortMs
      }
      return a.cursorKey.localeCompare(b.cursorKey)
    })

    let startIndex = 0
    if (cursor !== undefined) {
      const idx = merged.findIndex((item) => item.cursorKey === cursor)
      if (idx >= 0) {
        startIndex = idx + 1
      }
    }
    const slice = merged.slice(startIndex, startIndex + limit + 1)
    const hasMore = slice.length > limit
    const page = hasMore ? slice.slice(0, limit) : slice
    const nextCursor = hasMore ? (page.at(-1)?.cursorKey ?? null) : null

    const folderIds = page.filter((item) => item.type === 'folder').map((item) => item.id)
    const memoryIds = page.filter((item) => item.type === 'memory').map((item) => item.id)

    const [folders, memories, likeCounts] = await Promise.all([
      folderIds.length === 0
        ? Promise.resolve([])
        : this.prisma.folder.findMany({
            where: { id: { in: folderIds } },
            select: {
              id: true,
              name: true,
              coverMedia: { select: { id: true, storageKey: true, status: true, kind: true } },
              _count: { select: { memories: true, children: true } },
              memories: {
                orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
                take: 1,
                select: {
                  media: {
                    where: { status: 'ready', kind: 'photo' },
                    orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
                    take: 1,
                    select: { id: true, storageKey: true },
                  },
                },
              },
            },
          }),
      memoryIds.length === 0
        ? Promise.resolve([])
        : this.prisma.memory.findMany({
            where: { id: { in: memoryIds } },
            select: {
              id: true,
              folderId: true,
              title: true,
              description: true,
              happenedAt: true,
              place: true,
              coverMediaId: true,
              createdAt: true,
              folder: { select: { name: true } },
              media: {
                where: { status: 'ready' },
                orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
                select: { id: true, kind: true, storageKey: true },
              },
              _count: { select: { comments: true } },
            },
          }),
      memoryIds.length === 0
        ? Promise.resolve([])
        : this.prisma.reaction.groupBy({
            by: ['memoryId'],
            where: { memoryId: { in: memoryIds }, mediaId: null },
            _count: { _all: true },
          }),
    ])

    const foldersById = new Map(folders.map((folder) => [folder.id, folder]))
    const memoriesById = new Map(memories.map((memory) => [memory.id, memory]))
    const likesByMemory = new Map(likeCounts.map((row) => [row.memoryId, row._count._all]))

    const items: StoredSharedItem[] = []
    for (const item of page) {
      if (item.type === 'folder') {
        const folder = foldersById.get(item.id)
        if (folder === undefined) {
          continue
        }
        const explicitCover: StoredSharedCover | null =
          folder.coverMedia !== null &&
          folder.coverMedia.status === 'ready' &&
          folder.coverMedia.kind === 'photo'
            ? {
                mediaId: folder.coverMedia.id,
                storageKey: folder.coverMedia.storageKey,
                isAuto: false,
              }
            : null
        const fallbackPhoto = folder.memories[0]?.media[0]
        const autoCover: StoredSharedCover | null =
          fallbackPhoto === undefined
            ? null
            : { mediaId: fallbackPhoto.id, storageKey: fallbackPhoto.storageKey, isAuto: true }
        items.push({
          id: item.cursorKey,
          type: 'folder',
          folder: {
            id: folder.id,
            name: folder.name,
            memoryCount: folder._count.memories,
            folderCount: folder._count.children,
            cover: explicitCover ?? autoCover,
          },
          myLevel: 'comment',
        })
      } else {
        const memory = memoriesById.get(item.id)
        if (memory === undefined) {
          continue
        }
        let photos = 0
        let videos = 0
        let audios = 0
        let chosenCover: StoredSharedCover | null = null
        let latestPhoto: StoredSharedCover | null = null
        for (const media of memory.media) {
          if (media.kind === 'photo') {
            photos += 1
            latestPhoto ??= { mediaId: media.id, storageKey: media.storageKey, isAuto: true }
            if (media.id === memory.coverMediaId) {
              chosenCover = { mediaId: media.id, storageKey: media.storageKey, isAuto: false }
            }
          } else if (media.kind === 'video') {
            videos += 1
          } else {
            audios += 1
          }
        }
        items.push({
          id: item.cursorKey,
          type: 'memory',
          memory: {
            id: memory.id,
            title: memory.title,
            description: memory.description,
            happenedAt: formatDateOnly(memory.happenedAt),
            place: memory.place,
            folder: { id: memory.folderId, path: memory.folder.name },
            cover: chosenCover ?? latestPhoto,
            counts: {
              photos,
              videos,
              audios,
              comments: memory._count.comments,
              likes: likesByMemory.get(memory.id) ?? 0,
            },
            createdAt: memory.createdAt.toISOString(),
          },
          myLevel: item.level,
        })
      }
    }

    return { items, nextCursor }
  }
}
