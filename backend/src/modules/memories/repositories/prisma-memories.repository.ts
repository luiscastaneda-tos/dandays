import type { Prisma, PrismaClient } from '../../../generated/prisma/client'
import type {
  CreateMemoryParams,
  ListMemoriesByAccountParams,
  MemoriesRepository,
  StoredListMemoriesResult,
} from '../memories.repository'
import type {
  CreateMemoryOutcome,
  MemoryAccessMode,
  MemoryYearCount,
  PersonMemoriesFilter,
  RemoveMemoryOutcome,
  ReplaceMentionsOutcome,
  SetMemoryCoverOutcome,
  StoredMemoryCard,
  StoredMemoryCardAccess,
  StoredMemoryContribution,
  StoredMemoryCover,
  StoredMemoryDetail,
  StoredMemoryDetailAccess,
  StoredPersonMemoriesResult,
  StoredPersonMemoryItem,
  StoredPreviewPerson,
  UpdateMemoryInput,
  UpdateMemoryOutcome,
} from '../memories.service'

function formatDateOnly(date: Date | null): string | null {
  return date === null ? null : date.toISOString().slice(0, 10)
}

function parseDateOnly(value: string | null): Date | null {
  return value === null ? null : new Date(`${value}T00:00:00.000Z`)
}

interface FolderMeta {
  readonly id: string
  readonly name: string
  readonly parentId: string | null
  readonly inheritsAccess: boolean
}

function buildFolderPath(folderId: string, byId: ReadonlyMap<string, FolderMeta>): string {
  const names: string[] = []
  let cursor: string | null = folderId
  const seen = new Set<string>()
  while (cursor !== null && !seen.has(cursor)) {
    seen.add(cursor)
    const node = byId.get(cursor)
    if (node === undefined) {
      break
    }
    names.unshift(node.name)
    cursor = node.parentId
  }
  return names.join(' › ')
}

function collectOldAncestors(folderId: string, byId: ReadonlyMap<string, FolderMeta>): string[] {
  const result: string[] = []
  let cursor: string | null = folderId
  const seen = new Set<string>()
  while (cursor !== null && !seen.has(cursor)) {
    seen.add(cursor)
    result.push(cursor)
    cursor = byId.get(cursor)?.parentId ?? null
  }
  return result
}

export class PrismaMemoriesRepository implements MemoriesRepository {
  constructor(private readonly prisma: PrismaClient) {}

  async listSubtreeFolderIds(accountId: string, folderId: string): Promise<readonly string[]> {
    const allFolders = await this.prisma.folder.findMany({
      where: { accountId },
      select: { id: true, parentId: true },
    })
    if (!allFolders.some((folder) => folder.id === folderId)) {
      return []
    }
    const childrenByParent = new Map<string, string[]>()
    for (const folder of allFolders) {
      if (folder.parentId !== null) {
        const list = childrenByParent.get(folder.parentId) ?? []
        list.push(folder.id)
        childrenByParent.set(folder.parentId, list)
      }
    }
    const result: string[] = [folderId]
    const visited = new Set<string>([folderId])
    let cursor = 0
    while (cursor < result.length) {
      const current = result[cursor]
      cursor += 1
      if (current === undefined) {
        continue
      }
      for (const childId of childrenByParent.get(current) ?? []) {
        if (!visited.has(childId)) {
          visited.add(childId)
          result.push(childId)
        }
      }
    }
    return result
  }

  async listYears(
    accountId: string,
    folderIds?: readonly string[],
  ): Promise<readonly MemoryYearCount[]> {
    const rows = await this.prisma.memory.findMany({
      where: {
        accountId,
        ...(folderIds === undefined ? {} : { folderId: { in: [...folderIds] } }),
      },
      select: { happenedAt: true, createdAt: true },
    })
    const countsByYear = new Map<number, number>()
    for (const row of rows) {
      const effective = row.happenedAt ?? row.createdAt
      const year = effective.getUTCFullYear()
      countsByYear.set(year, (countsByYear.get(year) ?? 0) + 1)
    }
    return [...countsByYear.entries()]
      .sort((a, b) => b[0] - a[0])
      .map(([year, count]) => ({ year, count }))
  }

  async listForPerson(params: {
    readonly viewerUserId: string
    readonly accountId: string
    readonly personId: string
    readonly sharedBy: PersonMemoriesFilter
    readonly limit: number
    readonly cursor?: string | undefined
  }): Promise<StoredPersonMemoriesResult | null> {
    const person = await this.prisma.person.findUnique({
      where: { id_accountId: { id: params.personId, accountId: params.accountId } },
      select: { id: true, linkedUserId: true },
    })
    if (person === null) {
      return null
    }

    const meRows = await this.prisma.memory.findMany({
      where: {
        accountId: params.accountId,
        mentions: { some: { personId: person.id } },
      },
      select: { id: true, happenedAt: true, createdAt: true },
    })

    let themRows: { id: string; happenedAt: Date | null; createdAt: Date }[] = []
    if (person.linkedUserId !== null) {
      const theirMembership = await this.prisma.accountMember.findFirst({
        where: { userId: person.linkedUserId, role: 'owner' },
        select: { accountId: true },
      })
      if (theirMembership !== null && theirMembership.accountId !== params.accountId) {
        themRows = await this.findAccessibleMemoriesInAccount(
          theirMembership.accountId,
          params.viewerUserId,
        )
      }
    }

    const counts = {
      all: meRows.length + themRows.length,
      me: meRows.length,
      them: themRows.length,
    }

    const combined: {
      readonly id: string
      readonly sortMs: number
      readonly sharedBy: 'me' | 'them'
    }[] = []
    if (params.sharedBy === 'all' || params.sharedBy === 'me') {
      for (const row of meRows) {
        combined.push({
          id: row.id,
          sortMs: (row.happenedAt ?? row.createdAt).getTime(),
          sharedBy: 'me',
        })
      }
    }
    if (params.sharedBy === 'all' || params.sharedBy === 'them') {
      for (const row of themRows) {
        combined.push({
          id: row.id,
          sortMs: (row.happenedAt ?? row.createdAt).getTime(),
          sharedBy: 'them',
        })
      }
    }

    combined.sort((a, b) => {
      if (b.sortMs !== a.sortMs) {
        return b.sortMs - a.sortMs
      }
      return b.id.localeCompare(a.id)
    })

    let startIndex = 0
    if (params.cursor !== undefined) {
      const idx = combined.findIndex((item) => item.id === params.cursor)
      if (idx >= 0) {
        startIndex = idx + 1
      }
    }
    const slice = combined.slice(startIndex, startIndex + params.limit + 1)
    const hasMore = slice.length > params.limit
    const pageEntries = hasMore ? slice.slice(0, params.limit) : slice
    const nextCursor = hasMore ? (pageEntries.at(-1)?.id ?? null) : null
    if (pageEntries.length === 0) {
      return { items: [], counts, nextCursor: null }
    }

    const memoryIds = pageEntries.map((entry) => entry.id)
    const hydrated = await this.hydratePersonMemories(memoryIds)
    const items: StoredPersonMemoryItem[] = []
    for (const entry of pageEntries) {
      const found = hydrated.get(entry.id)
      if (found !== undefined) {
        items.push({
          card: found.card,
          sharedBy: entry.sharedBy,
          owner: found.owner,
        })
      }
    }
    return { items, counts, nextCursor }
  }

  private async findAccessibleMemoriesInAccount(
    ownerAccountId: string,
    viewerUserId: string,
  ): Promise<{ id: string; happenedAt: Date | null; createdAt: Date }[]> {
    const viewerPerson = await this.prisma.person.findFirst({
      where: { accountId: ownerAccountId, linkedUserId: viewerUserId },
      select: {
        id: true,
        tags: { select: { tagId: true } },
      },
    })
    if (viewerPerson === null) {
      return []
    }
    const tagIds = viewerPerson.tags.map((entry) => entry.tagId)
    const grants = await this.prisma.accessGrant.findMany({
      where: {
        accountId: ownerAccountId,
        OR: [
          { personId: viewerPerson.id },
          ...(tagIds.length > 0 ? [{ tagId: { in: tagIds } }] : []),
        ],
      },
      select: { folderId: true, memoryId: true },
    })
    if (grants.length === 0) {
      return []
    }
    const directMemoryIds = new Set<string>()
    const grantedFolderIds = new Set<string>()
    for (const grant of grants) {
      if (grant.memoryId !== null) {
        directMemoryIds.add(grant.memoryId)
      }
      if (grant.folderId !== null) {
        grantedFolderIds.add(grant.folderId)
      }
    }

    const accessibleFolderIds = new Set<string>(grantedFolderIds)
    if (grantedFolderIds.size > 0) {
      const allFolders = await this.prisma.folder.findMany({
        where: { accountId: ownerAccountId },
        select: { id: true, parentId: true, inheritsAccess: true },
      })
      const childrenByParent = new Map<string, { id: string; inheritsAccess: boolean }[]>()
      for (const folder of allFolders) {
        if (folder.parentId !== null) {
          const list = childrenByParent.get(folder.parentId) ?? []
          list.push({ id: folder.id, inheritsAccess: folder.inheritsAccess })
          childrenByParent.set(folder.parentId, list)
        }
      }
      const queue = [...grantedFolderIds]
      let queueIndex = 0
      while (queueIndex < queue.length) {
        const current = queue[queueIndex]
        queueIndex += 1
        if (current === undefined) {
          continue
        }
        for (const child of childrenByParent.get(current) ?? []) {
          if (child.inheritsAccess && !accessibleFolderIds.has(child.id)) {
            accessibleFolderIds.add(child.id)
            queue.push(child.id)
          }
        }
      }
    }

    const orFilters: Prisma.MemoryWhereInput[] = []
    if (directMemoryIds.size > 0) {
      orFilters.push({ id: { in: [...directMemoryIds] } })
    }
    if (accessibleFolderIds.size > 0) {
      orFilters.push({ folderId: { in: [...accessibleFolderIds] } })
    }
    if (orFilters.length === 0) {
      return []
    }
    return await this.prisma.memory.findMany({
      where: { accountId: ownerAccountId, OR: orFilters },
      select: { id: true, happenedAt: true, createdAt: true },
    })
  }

  private async hydratePersonMemories(memoryIds: readonly string[]): Promise<
    Map<
      string,
      {
        readonly card: StoredMemoryCard
        readonly owner: {
          readonly userId: string
          readonly displayName: string
          readonly avatarPath: string | null
        }
      }
    >
  > {
    const [rows, likeCounts] = await Promise.all([
      this.prisma.memory.findMany({
        where: { id: { in: [...memoryIds] } },
        select: {
          id: true,
          accountId: true,
          folderId: true,
          title: true,
          description: true,
          happenedAt: true,
          place: true,
          coverMediaId: true,
          createdAt: true,
          folder: { select: { name: true } },
          account: {
            select: {
              members: {
                where: { role: 'owner' },
                orderBy: { createdAt: 'asc' },
                take: 1,
                select: {
                  user: { select: { id: true, displayName: true, avatarPath: true } },
                },
              },
            },
          },
          media: {
            where: { status: 'ready' },
            orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
            select: { id: true, kind: true, storageKey: true },
          },
          _count: { select: { comments: true } },
        },
      }),
      this.prisma.reaction.groupBy({
        by: ['memoryId'],
        where: { memoryId: { in: [...memoryIds] }, mediaId: null },
        _count: { _all: true },
      }),
    ])
    const likesByMemory = new Map(likeCounts.map((row) => [row.memoryId, row._count._all]))
    const result = new Map<
      string,
      {
        readonly card: StoredMemoryCard
        readonly owner: {
          readonly userId: string
          readonly displayName: string
          readonly avatarPath: string | null
        }
      }
    >()
    for (const row of rows) {
      let photos = 0
      let videos = 0
      let audios = 0
      let chosenCover: StoredMemoryCover | null = null
      let latestPhoto: StoredMemoryCover | null = null
      for (const item of row.media) {
        if (item.kind === 'photo') {
          photos += 1
          latestPhoto ??= { mediaId: item.id, storageKey: item.storageKey, isAuto: true }
          if (item.id === row.coverMediaId) {
            chosenCover = { mediaId: item.id, storageKey: item.storageKey, isAuto: false }
          }
        } else if (item.kind === 'video') {
          videos += 1
        } else {
          audios += 1
        }
      }
      const ownerUser = row.account.members[0]?.user
      result.set(row.id, {
        card: {
          id: row.id,
          title: row.title,
          description: row.description,
          happenedAt: formatDateOnly(row.happenedAt),
          place: row.place,
          folder: { id: row.folderId, path: row.folder.name },
          cover: chosenCover ?? latestPhoto,
          counts: {
            photos,
            videos,
            audios,
            comments: row._count.comments,
            likes: likesByMemory.get(row.id) ?? 0,
          },
          access: null,
          createdAt: row.createdAt.toISOString(),
        },
        owner: {
          userId: ownerUser?.id ?? '',
          displayName: ownerUser?.displayName ?? '',
          avatarPath: ownerUser?.avatarPath ?? null,
        },
      })
    }
    return result
  }

  async listByAccount(params: ListMemoriesByAccountParams): Promise<StoredListMemoriesResult> {
    const where: Prisma.MemoryWhereInput = { accountId: params.accountId }
    if (params.folderIds !== undefined) {
      where.folderId = { in: [...params.folderIds] }
    }
    if (params.year !== undefined) {
      const start = new Date(Date.UTC(params.year, 0, 1))
      const end = new Date(Date.UTC(params.year + 1, 0, 1))
      where.OR = [
        { happenedAt: { gte: start, lt: end } },
        { happenedAt: null, createdAt: { gte: start, lt: end } },
      ]
    }
    const orderBy: Prisma.MemoryOrderByWithRelationInput[] =
      params.sort === 'happened'
        ? [{ happenedAt: { sort: 'desc', nulls: 'last' } }, { createdAt: 'desc' }, { id: 'desc' }]
        : [{ createdAt: 'desc' }, { id: 'desc' }]
    const rows = await this.prisma.memory.findMany({
      where,
      orderBy,
      ...(params.cursor === undefined ? {} : { cursor: { id: params.cursor }, skip: 1 }),
      take: params.limit + 1,
      select: {
        id: true,
        folderId: true,
        title: true,
        description: true,
        happenedAt: true,
        place: true,
        coverMediaId: true,
        createdAt: true,
        media: {
          where: { status: 'ready' },
          orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
          select: { id: true, kind: true, storageKey: true },
        },
        _count: {
          select: {
            comments: true,
          },
        },
      },
    })
    const hasMore = rows.length > params.limit
    const pageRows = hasMore ? rows.slice(0, params.limit) : rows
    const memoryIds = pageRows.map((row) => row.id)
    const [likeGroups, folderTree, accessByMemoryId] = await Promise.all([
      memoryIds.length === 0
        ? Promise.resolve([])
        : this.prisma.reaction.groupBy({
            by: ['memoryId'],
            where: { memoryId: { in: memoryIds }, mediaId: null },
            _count: { _all: true },
          }),
      params.includeFolderPath || params.includeOwnerAccess
        ? this.prisma.folder.findMany({
            where: { accountId: params.accountId },
            select: { id: true, name: true, parentId: true, inheritsAccess: true },
          })
        : Promise.resolve([]),
      params.includeOwnerAccess && memoryIds.length > 0
        ? this.computeCardAccessMap(
            params.accountId,
            pageRows.map((row) => ({ id: row.id, folderId: row.folderId })),
          )
        : Promise.resolve(new Map<string, StoredMemoryCardAccess>()),
    ])
    const likesByMemory = new Map(likeGroups.map((group) => [group.memoryId, group._count._all]))
    const folderById = new Map(folderTree.map((folder) => [folder.id, folder]))

    const items: StoredMemoryCard[] = pageRows.map((row) => {
      let photos = 0
      let videos = 0
      let audios = 0
      let chosenCover: StoredMemoryCover | null = null
      let latestPhoto: StoredMemoryCover | null = null
      for (const file of row.media) {
        if (file.kind === 'photo') {
          photos += 1
          latestPhoto ??= { mediaId: file.id, storageKey: file.storageKey, isAuto: true }
          if (file.id === row.coverMediaId) {
            chosenCover = { mediaId: file.id, storageKey: file.storageKey, isAuto: false }
          }
        } else if (file.kind === 'video') {
          videos += 1
        } else {
          audios += 1
        }
      }
      return {
        id: row.id,
        title: row.title,
        description: row.description,
        happenedAt: formatDateOnly(row.happenedAt),
        place: row.place,
        folder: {
          id: row.folderId,
          path: params.includeFolderPath ? buildFolderPath(row.folderId, folderById) : null,
        },
        cover: chosenCover ?? latestPhoto,
        counts: {
          photos,
          videos,
          audios,
          comments: row._count.comments,
          likes: likesByMemory.get(row.id) ?? 0,
        },
        access: params.includeOwnerAccess ? (accessByMemoryId.get(row.id) ?? null) : null,
        createdAt: row.createdAt.toISOString(),
      }
    })
    return {
      items,
      nextCursor: hasMore ? (pageRows.at(-1)?.id ?? null) : null,
    }
  }

  async findDetailById(
    memoryId: string,
    viewerUserId: string,
    includeOwnerData: boolean,
  ): Promise<StoredMemoryDetail | null> {
    const row = await this.prisma.memory.findUnique({
      where: { id: memoryId },
      select: {
        id: true,
        accountId: true,
        title: true,
        description: true,
        happenedAt: true,
        place: true,
        coverMediaId: true,
        createdAt: true,
        updatedAt: true,
        folder: { select: { id: true, name: true } },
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
        media: {
          where: { status: 'ready' },
          orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
          select: {
            id: true,
            kind: true,
            storageKey: true,
            sizeBytes: true,
            uploadedBy: {
              select: { id: true, displayName: true, avatarPath: true },
            },
          },
        },
        mentions: {
          where: { mediaId: null },
          orderBy: { createdAt: 'asc' },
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
        reactions: {
          where: { mediaId: null },
          orderBy: { createdAt: 'desc' },
          select: {
            userId: true,
            user: { select: { displayName: true, avatarPath: true } },
          },
        },
        _count: { select: { comments: true } },
      },
    })
    if (row === null) {
      return null
    }
    const ownerUser = row.account.members[0]?.user
    if (ownerUser === undefined) {
      return null
    }
    let photos = 0
    let videos = 0
    let audios = 0
    let storageBytes = 0
    let chosenCover: StoredMemoryCover | null = null
    let latestPhoto: StoredMemoryCover | null = null
    const contribMap = new Map<
      string,
      {
        user: { userId: string; displayName: string; avatarPath: string | null }
        photos: number
        videos: number
        audios: number
      }
    >()
    for (const file of row.media) {
      storageBytes += Number(file.sizeBytes)
      const current = contribMap.get(file.uploadedBy.id) ?? {
        user: {
          userId: file.uploadedBy.id,
          displayName: file.uploadedBy.displayName,
          avatarPath: file.uploadedBy.avatarPath,
        },
        photos: 0,
        videos: 0,
        audios: 0,
      }
      if (file.kind === 'photo') {
        photos += 1
        current.photos += 1
        latestPhoto ??= { mediaId: file.id, storageKey: file.storageKey, isAuto: true }
        if (file.id === row.coverMediaId) {
          chosenCover = { mediaId: file.id, storageKey: file.storageKey, isAuto: false }
        }
      } else if (file.kind === 'video') {
        videos += 1
        current.videos += 1
      } else {
        audios += 1
        current.audios += 1
      }
      contribMap.set(file.uploadedBy.id, current)
    }
    const contributions: StoredMemoryContribution[] = [...contribMap.values()].sort(
      (left, right) => {
        if (left.user.userId === ownerUser.id) {
          return -1
        }
        if (right.user.userId === ownerUser.id) {
          return 1
        }
        const leftTotal = left.photos + left.videos + left.audios
        const rightTotal = right.photos + right.videos + right.audios
        return rightTotal - leftTotal
      },
    )
    const access = includeOwnerData
      ? await this.computeDetailAccess(row.accountId, row.id, row.folder.id)
      : null

    return {
      id: row.id,
      accountId: row.accountId,
      title: row.title,
      description: row.description,
      happenedAt: formatDateOnly(row.happenedAt),
      place: row.place,
      folder: row.folder,
      owner: {
        userId: ownerUser.id,
        displayName: ownerUser.displayName,
        username: ownerUser.username,
        avatarPath: ownerUser.avatarPath,
      },
      cover: chosenCover ?? latestPhoto,
      mentions: row.mentions.map((mention) => ({
        personId: mention.person.id,
        displayName: mention.person.nickname ?? mention.person.linkedUser?.displayName ?? '',
        avatarPath: mention.person.avatarPath ?? mention.person.linkedUser?.avatarPath ?? null,
      })),
      counts: {
        photos,
        videos,
        audios,
        comments: row._count.comments,
        likes: row.reactions.length,
      },
      likes: {
        likedByMe: row.reactions.some((reaction) => reaction.userId === viewerUserId),
        preview: row.reactions.slice(0, 3).map((reaction) => ({
          userId: reaction.userId,
          displayName: reaction.user.displayName,
          avatarPath: reaction.user.avatarPath,
        })),
      },
      contributions,
      storageBytes,
      access,
      createdAt: row.createdAt.toISOString(),
      updatedAt: row.updatedAt.toISOString(),
    }
  }

  async create(params: CreateMemoryParams): Promise<CreateMemoryOutcome> {
    return this.prisma.$transaction(async (tx): Promise<CreateMemoryOutcome> => {
      const folder = await tx.folder.findUnique({
        where: { id_accountId: { id: params.folderId, accountId: params.accountId } },
        select: { id: true },
      })
      if (folder === null) {
        return { status: 'folder_not_found' }
      }
      if (params.mentionPersonIds.length > 0) {
        const ownedCount = await tx.person.count({
          where: { accountId: params.accountId, id: { in: [...params.mentionPersonIds] } },
        })
        if (ownedCount !== params.mentionPersonIds.length) {
          return { status: 'invalid_mentions' }
        }
      }
      const created = await tx.memory.create({
        data: {
          accountId: params.accountId,
          folderId: params.folderId,
          createdByUserId: params.createdByUserId,
          title: params.title,
          description: params.description,
          happenedAt: parseDateOnly(params.happenedAt),
          place: params.place,
          ...(params.mentionPersonIds.length === 0
            ? {}
            : {
                mentions: {
                  create: params.mentionPersonIds.map((personId) => ({ personId })),
                },
              }),
        },
        select: { id: true },
      })
      return { status: 'created', memoryId: created.id }
    })
  }

  async update(
    accountId: string,
    memoryId: string,
    input: UpdateMemoryInput,
  ): Promise<UpdateMemoryOutcome> {
    return this.prisma.$transaction(async (tx): Promise<UpdateMemoryOutcome> => {
      const existing = await tx.memory.findUnique({
        where: { id_accountId: { id: memoryId, accountId } },
        select: { id: true, folderId: true },
      })
      if (existing === null) {
        return { status: 'not_found' }
      }
      const nextFolderId =
        input.folderId !== undefined && input.folderId !== existing.folderId ? input.folderId : null
      let oldAncestors: string[] = []
      if (nextFolderId !== null) {
        const allFolders = await tx.folder.findMany({
          where: { accountId },
          select: { id: true, name: true, parentId: true, inheritsAccess: true },
        })
        const byId = new Map(allFolders.map((folder) => [folder.id, folder]))
        if (!byId.has(nextFolderId)) {
          return { status: 'folder_not_found' }
        }
        oldAncestors = collectOldAncestors(existing.folderId, byId)
      }
      await tx.memory.update({
        where: { id_accountId: { id: memoryId, accountId } },
        data: {
          ...(input.folderId === undefined ? {} : { folderId: input.folderId }),
          ...(input.title === undefined ? {} : { title: input.title }),
          ...(input.description === undefined ? {} : { description: input.description }),
          ...(input.happenedAt === undefined
            ? {}
            : { happenedAt: parseDateOnly(input.happenedAt) }),
          ...(input.place === undefined ? {} : { place: input.place }),
        },
      })
      if (nextFolderId !== null && oldAncestors.length > 0) {
        await tx.folder.updateMany({
          where: {
            accountId,
            id: { in: oldAncestors },
            coverMedia: { memoryId },
          },
          data: { coverMediaId: null },
        })
      }
      return { status: 'updated' }
    })
  }

  async remove(accountId: string, memoryId: string): Promise<RemoveMemoryOutcome> {
    return this.prisma.$transaction(async (tx): Promise<RemoveMemoryOutcome> => {
      const existing = await tx.memory.findUnique({
        where: { id_accountId: { id: memoryId, accountId } },
        select: {
          id: true,
          media: { select: { storageKey: true } },
        },
      })
      if (existing === null) {
        return { status: 'not_found' }
      }
      const storageKeys = existing.media.map((file) => file.storageKey)
      await tx.memory.delete({
        where: { id_accountId: { id: memoryId, accountId } },
      })
      return { status: 'deleted', storageKeys }
    })
  }

  async replaceMentions(
    accountId: string,
    memoryId: string,
    personIds: readonly string[],
  ): Promise<ReplaceMentionsOutcome> {
    return this.prisma.$transaction(async (tx): Promise<ReplaceMentionsOutcome> => {
      const existing = await tx.memory.findUnique({
        where: { id_accountId: { id: memoryId, accountId } },
        select: { id: true },
      })
      if (existing === null) {
        return { status: 'not_found' }
      }
      if (personIds.length > 0) {
        const ownedCount = await tx.person.count({
          where: { accountId, id: { in: [...personIds] } },
        })
        if (ownedCount !== personIds.length) {
          return { status: 'invalid_mentions' }
        }
      }
      await tx.mention.deleteMany({ where: { memoryId, mediaId: null } })
      if (personIds.length > 0) {
        await tx.mention.createMany({
          data: personIds.map((personId) => ({ memoryId, personId })),
        })
      }
      const updated = await tx.mention.findMany({
        where: { memoryId, mediaId: null },
        orderBy: { createdAt: 'asc' },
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
      })
      return {
        status: 'updated',
        mentions: updated.map((entry) => ({
          personId: entry.person.id,
          displayName: entry.person.nickname ?? entry.person.linkedUser?.displayName ?? '',
          avatarPath: entry.person.avatarPath ?? entry.person.linkedUser?.avatarPath ?? null,
        })),
      }
    })
  }

  async setCover(
    accountId: string,
    memoryId: string,
    mediaId: string | null,
  ): Promise<SetMemoryCoverOutcome> {
    return this.prisma.$transaction(async (tx): Promise<SetMemoryCoverOutcome> => {
      const existing = await tx.memory.findUnique({
        where: { id_accountId: { id: memoryId, accountId } },
        select: { id: true },
      })
      if (existing === null) {
        return { status: 'not_found' }
      }
      if (mediaId !== null) {
        const media = await tx.media.findUnique({
          where: { id: mediaId },
          select: { id: true, memoryId: true, kind: true, status: true, storageKey: true },
        })
        if (media?.memoryId !== memoryId || media.kind !== 'photo' || media.status !== 'ready') {
          return { status: 'invalid_cover' }
        }
        await tx.memory.update({
          where: { id_accountId: { id: memoryId, accountId } },
          data: { coverMediaId: media.id },
        })
        return {
          status: 'updated',
          cover: { mediaId: media.id, storageKey: media.storageKey, isAuto: false },
        }
      }
      await tx.memory.update({
        where: { id_accountId: { id: memoryId, accountId } },
        data: { coverMediaId: null },
      })
      const latest = await tx.media.findFirst({
        where: { memoryId, kind: 'photo', status: 'ready' },
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
        select: { id: true, storageKey: true },
      })
      return {
        status: 'updated',
        cover:
          latest === null
            ? null
            : { mediaId: latest.id, storageKey: latest.storageKey, isAuto: true },
      }
    })
  }

  private async computeCardAccessMap(
    accountId: string,
    memories: readonly { id: string; folderId: string }[],
  ): Promise<ReadonlyMap<string, StoredMemoryCardAccess>> {
    const memoryIds = memories.map((memory) => memory.id)
    const [allFolders, folderGrants, memoryGrants] = await Promise.all([
      this.prisma.folder.findMany({
        where: { accountId },
        select: { id: true, name: true, parentId: true, inheritsAccess: true },
      }),
      this.prisma.accessGrant.findMany({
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
      this.prisma.accessGrant.findMany({
        where: { accountId, memoryId: { in: memoryIds } },
        select: {
          memoryId: true,
          level: true,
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
    const folderPeople = new Map<string, Map<string, StoredPreviewPerson>>()
    for (const grant of folderGrants) {
      if (grant.folderId === null) {
        continue
      }
      const bucket = folderPeople.get(grant.folderId) ?? new Map<string, StoredPreviewPerson>()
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
      folderPeople.set(grant.folderId, bucket)
    }
    const result = new Map<string, StoredMemoryCardAccess>()
    for (const memory of memories) {
      const combined = new Map<string, StoredPreviewPerson>()
      let hasCollab = false
      let hasDirect = false
      for (const grant of memoryGrants) {
        if (grant.memoryId !== memory.id) {
          continue
        }
        hasDirect = true
        if (grant.level === 'contribute') {
          hasCollab = true
        }
        const people =
          grant.person !== null
            ? [grant.person]
            : (grant.tag?.persons.map((entry) => entry.person) ?? [])
        for (const person of people) {
          combined.set(person.id, {
            displayName: person.nickname ?? person.linkedUser?.displayName ?? '',
            avatarPath: person.avatarPath ?? person.linkedUser?.avatarPath ?? null,
          })
        }
      }
      let hasInherited = false
      let cursor: string | null = memory.folderId
      const seen = new Set<string>()
      while (cursor !== null && !seen.has(cursor)) {
        seen.add(cursor)
        const folder = folderById.get(cursor)
        if (folder === undefined) {
          break
        }
        const people = folderPeople.get(folder.id)
        if (people !== undefined && people.size > 0) {
          hasInherited = true
          for (const [personId, preview] of people) {
            if (!combined.has(personId)) {
              combined.set(personId, preview)
            }
          }
        }
        if (!folder.inheritsAccess) {
          break
        }
        cursor = folder.parentId
      }
      const mode: MemoryAccessMode = hasCollab
        ? 'collab'
        : hasDirect
          ? 'shared'
          : hasInherited
            ? 'inherited'
            : 'private'
      const values = [...combined.values()]
      result.set(memory.id, {
        mode,
        peopleCount: values.length,
        preview: values.slice(0, 3),
      })
    }
    return result
  }

  private async computeDetailAccess(
    accountId: string,
    memoryId: string,
    folderId: string,
  ): Promise<StoredMemoryDetailAccess> {
    const [allFolders, folderGrants, memoryGrants] = await Promise.all([
      this.prisma.folder.findMany({
        where: { accountId },
        select: { id: true, name: true, parentId: true, inheritsAccess: true },
      }),
      this.prisma.accessGrant.findMany({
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
      this.prisma.accessGrant.findMany({
        where: { accountId, memoryId },
        select: {
          level: true,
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
    const folderPeople = new Map<string, Map<string, StoredPreviewPerson>>()
    for (const grant of folderGrants) {
      if (grant.folderId === null) {
        continue
      }
      const bucket = folderPeople.get(grant.folderId) ?? new Map<string, StoredPreviewPerson>()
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
      folderPeople.set(grant.folderId, bucket)
    }
    const inheritedPeople = new Map<string, StoredPreviewPerson>()
    let topInheritedFolder: { id: string; name: string } | null = null
    let cursor: string | null = folderId
    const seen = new Set<string>()
    while (cursor !== null && !seen.has(cursor)) {
      seen.add(cursor)
      const folder = folderById.get(cursor)
      if (folder === undefined) {
        break
      }
      const people = folderPeople.get(folder.id)
      if (people !== undefined && people.size > 0) {
        topInheritedFolder ??= { id: folder.id, name: folder.name }
        for (const [personId, preview] of people) {
          inheritedPeople.set(personId, preview)
        }
      }
      if (!folder.inheritsAccess) {
        break
      }
      cursor = folder.parentId
    }
    const directComment = new Set<string>()
    const directContribute = new Set<string>()
    const combined = new Map<string, StoredPreviewPerson>(inheritedPeople)
    for (const grant of memoryGrants) {
      const people =
        grant.person !== null
          ? [grant.person]
          : (grant.tag?.persons.map((entry) => entry.person) ?? [])
      for (const person of people) {
        combined.set(person.id, {
          displayName: person.nickname ?? person.linkedUser?.displayName ?? '',
          avatarPath: person.avatarPath ?? person.linkedUser?.avatarPath ?? null,
        })
        if (grant.level === 'contribute') {
          directContribute.add(person.id)
        } else {
          directComment.add(person.id)
        }
      }
    }
    const allPeople = [...combined.values()]
    return {
      inherited:
        topInheritedFolder === null
          ? null
          : { fromFolder: topInheritedFolder, peopleCount: inheritedPeople.size },
      direct: {
        comment: directComment.size,
        contribute: directContribute.size,
      },
      peopleCount: allPeople.length,
      preview: allPeople.slice(0, 3),
    }
  }
}
