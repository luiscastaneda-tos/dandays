import type { PrismaClient } from '../../../generated/prisma/client'
import {
  expandInheritingFolders,
  type FolderInheritanceNode,
} from '../../../infra/prisma-access-summary'
import { findFolderAutoCovers } from '../../../infra/prisma-folder-covers'
import { summarizeMemoryMedia } from '../../../shared/storage/media-rules'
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
  readonly visibleChildCounts: ReadonlyMap<string, number>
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
      select: { linkedUserId: true, relationship: true, fullName: true, nickname: true },
    })
    const labelByUserId = new Map<string, string | null>()
    for (const row of myLabels) {
      if (row.linkedUserId !== null) {
        labelByUserId.set(
          row.linkedUserId,
          row.relationship ?? row.nickname ?? row.fullName ?? null,
        )
      }
    }

    const validPersons = linkedPersons.flatMap((person) => {
      const ownerUser = person.account.members[0]?.user
      if (ownerUser === undefined) {
        return []
      }
      return [{ person, ownerUser, tagIds: new Set(person.tags.map((entry) => entry.tagId)) }]
    })
    if (validPersons.length === 0) {
      return []
    }

    const accountIds = validPersons.map((entry) => entry.person.accountId)
    const personIds = validPersons.map((entry) => entry.person.id)
    const allTagIds = [...new Set(validPersons.flatMap((entry) => [...entry.tagIds]))]

    const [allGrants, contactsMemories] = await Promise.all([
      this.prisma.accessGrant.findMany({
        where: {
          accountId: { in: accountIds },
          OR: [
            { personId: { in: personIds } },
            ...(allTagIds.length > 0 ? [{ tagId: { in: allTagIds } }] : []),
          ],
        },
        select: {
          accountId: true,
          personId: true,
          tagId: true,
          folderId: true,
          memoryId: true,
          level: true,
          createdAt: true,
          memory: {
            select: {
              id: true,
              folderId: true,
              viewMode: true,
              uploadMode: true,
              createdAt: true,
            },
          },
        },
      }),
      this.prisma.memory.findMany({
        where: {
          accountId: { in: accountIds },
          OR: [{ viewMode: 'contacts' }, { uploadMode: 'contacts' }],
        },
        select: {
          id: true,
          accountId: true,
          folderId: true,
          viewMode: true,
          uploadMode: true,
          createdAt: true,
        },
      }),
    ])

    const grantsByAccount = new Map<string, (typeof allGrants)[number][]>()
    for (const grant of allGrants) {
      const bucket = grantsByAccount.get(grant.accountId) ?? []
      bucket.push(grant)
      grantsByAccount.set(grant.accountId, bucket)
    }

    const contactsMemoriesByAccount = new Map<string, (typeof contactsMemories)[number][]>()
    for (const mem of contactsMemories) {
      const bucket = contactsMemoriesByAccount.get(mem.accountId) ?? []
      bucket.push(mem)
      contactsMemoriesByAccount.set(mem.accountId, bucket)
    }

    const activeEntries = validPersons.flatMap((entry) => {
      const accountGrants = (grantsByAccount.get(entry.person.accountId) ?? []).filter(
        (grant) =>
          grant.personId === entry.person.id ||
          (grant.tagId !== null && entry.tagIds.has(grant.tagId)),
      )
      const accountContactsMemories = contactsMemoriesByAccount.get(entry.person.accountId) ?? []
      return accountGrants.length === 0 && accountContactsMemories.length === 0
        ? []
        : [{ ...entry, grants: accountGrants, contactsMemories: accountContactsMemories }]
    })
    if (activeEntries.length === 0) {
      return []
    }

    const accountIdsWithFolderGrants = activeEntries
      .filter((entry) => entry.grants.some((grant) => grant.folderId !== null))
      .map((entry) => entry.person.accountId)

    const allFolders =
      accountIdsWithFolderGrants.length === 0
        ? []
        : await this.prisma.folder.findMany({
            where: { accountId: { in: accountIdsWithFolderGrants } },
            select: { id: true, accountId: true, parentId: true, inheritsAccess: true },
          })

    const foldersByAccount = new Map<string, FolderInheritanceNode[]>()
    for (const folder of allFolders) {
      const bucket = foldersByAccount.get(folder.accountId) ?? []
      bucket.push(folder)
      foldersByAccount.set(folder.accountId, bucket)
    }

    const results: ComputedAccountShare[] = []
    for (const { person, ownerUser, grants, contactsMemories: accountContacts } of activeEntries) {
      const grantedFolderIds = new Set<string>()
      const folderSortMs = new Map<string, number>()
      const directMemoryMap = new Map<
        string,
        { folderId: string; level: 'comment' | 'contribute'; sortMs: number }
      >()
      let lastActivityMs = 0

      for (const grant of grants) {
        const ms = grant.createdAt.getTime()
        if (grant.folderId !== null) {
          if (ms > lastActivityMs) {
            lastActivityMs = ms
          }
          grantedFolderIds.add(grant.folderId)
          const existingMs = folderSortMs.get(grant.folderId) ?? 0
          if (ms > existingMs) {
            folderSortMs.set(grant.folderId, ms)
          }
        }
        if (grant.memoryId !== null && grant.memory !== null) {
          const canUpload =
            grant.memory.uploadMode === 'contacts' ||
            (grant.memory.uploadMode === 'selected' && grant.level === 'contribute')
          const canView =
            canUpload ||
            grant.memory.viewMode === 'inherit' ||
            grant.memory.viewMode === 'contacts' ||
            grant.memory.viewMode === 'selected'
          if (!canView) {
            continue
          }
          const effectiveLevel: 'comment' | 'contribute' = canUpload ? 'contribute' : 'comment'
          const existing = directMemoryMap.get(grant.memoryId)
          const memMs = Math.max(ms, grant.memory.createdAt.getTime())
          if (memMs > lastActivityMs) {
            lastActivityMs = memMs
          }
          if (existing === undefined) {
            directMemoryMap.set(grant.memoryId, {
              folderId: grant.memory.folderId,
              level: effectiveLevel,
              sortMs: memMs,
            })
          } else {
            directMemoryMap.set(grant.memoryId, {
              folderId: existing.folderId,
              level:
                existing.level === 'contribute' || effectiveLevel === 'contribute'
                  ? 'contribute'
                  : 'comment',
              sortMs: Math.max(existing.sortMs, memMs),
            })
          }
        }
      }

      for (const mem of accountContacts) {
        const memMs = mem.createdAt.getTime()
        if (memMs > lastActivityMs) {
          lastActivityMs = memMs
        }
        const level: 'comment' | 'contribute' =
          mem.uploadMode === 'contacts' ? 'contribute' : 'comment'
        const existing = directMemoryMap.get(mem.id)
        if (existing === undefined) {
          directMemoryMap.set(mem.id, {
            folderId: mem.folderId,
            level,
            sortMs: memMs,
          })
        } else {
          directMemoryMap.set(mem.id, {
            folderId: existing.folderId,
            level:
              existing.level === 'contribute' || level === 'contribute' ? 'contribute' : 'comment',
            sortMs: Math.max(existing.sortMs, memMs),
          })
        }
      }

      const accountFolders = foldersByAccount.get(person.accountId) ?? []
      const folderById = new Map(accountFolders.map((folder) => [folder.id, folder]))
      const allAccessibleFolders = expandInheritingFolders(grantedFolderIds, accountFolders)
      const visibleChildCounts = new Map<string, number>()
      for (const folderId of allAccessibleFolders) {
        const node = folderById.get(folderId)
        if (node?.parentId !== null && node?.parentId !== undefined) {
          if (allAccessibleFolders.has(node.parentId)) {
            visibleChildCounts.set(node.parentId, (visibleChildCounts.get(node.parentId) ?? 0) + 1)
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
        visibleChildCounts,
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
              coverStorageKey: true,
              coverMedia: { select: { id: true, storageKey: true, status: true, kind: true } },
              _count: { select: { memories: true } },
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
              coverStorageKey: true,
              createdAt: true,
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

    const needingAutoCover = folders
      .filter(
        (folder) =>
          folder.coverStorageKey === null &&
          (folder.coverMedia?.kind !== 'photo' || folder.coverMedia.status !== 'ready'),
      )
      .map((folder) => folder.id)
    const autoCovers = await findFolderAutoCovers(this.prisma, needingAutoCover)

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
          folder.coverStorageKey !== null
            ? { mediaId: null, storageKey: folder.coverStorageKey, isAuto: false }
            : folder.coverMedia !== null &&
                folder.coverMedia.status === 'ready' &&
                folder.coverMedia.kind === 'photo'
              ? {
                  mediaId: folder.coverMedia.id,
                  storageKey: folder.coverMedia.storageKey,
                  isAuto: false,
                }
              : null
        items.push({
          id: item.cursorKey,
          type: 'folder',
          folder: {
            id: folder.id,
            name: folder.name,
            memoryCount: folder._count.memories,
            folderCount: entry.visibleChildCounts.get(folder.id) ?? 0,
            cover: explicitCover ?? autoCovers.get(folder.id) ?? null,
          },
          myLevel: 'comment',
        })
      } else {
        const memory = memoriesById.get(item.id)
        if (memory === undefined) {
          continue
        }
        const summary = summarizeMemoryMedia(memory.media, memory.coverMediaId)
        const cover: StoredSharedCover | null =
          memory.coverStorageKey !== null
            ? { mediaId: null, storageKey: memory.coverStorageKey, isAuto: false }
            : summary.cover
        items.push({
          id: item.cursorKey,
          type: 'memory',
          memory: {
            id: memory.id,
            title: memory.title,
            description: memory.description,
            happenedAt: formatDateOnly(memory.happenedAt),
            place: memory.place,
            folder: { id: memory.folderId, path: null },
            cover,
            counts: {
              photos: summary.photos,
              videos: summary.videos,
              audios: summary.audios,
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
