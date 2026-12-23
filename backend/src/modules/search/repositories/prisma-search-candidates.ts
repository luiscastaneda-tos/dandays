import type { Prisma, PrismaClient } from '../../../generated/prisma/client'
import { expandInheritingFolders } from '../../../infra/prisma-access-summary'
import type { SearchMatch, StoredSearchOwner } from '../search.types'

export interface FolderNode {
  readonly id: string
  readonly accountId: string
  readonly name: string
  readonly parentId: string | null
  readonly inheritsAccess: boolean
}

export interface FolderCandidate {
  readonly id: string
  readonly accountId: string
  readonly name: string
  readonly parent: { readonly id: string; readonly name: string } | null
  readonly visibleChildCount: number | null
  readonly isMine: boolean
  readonly owner: StoredSearchOwner | null
}

export interface MemoryCandidate {
  readonly id: string
  readonly accountId: string
  readonly folderId: string
  readonly title: string
  readonly description: string | null
  readonly place: string | null
  readonly happenedAt: Date | null
  readonly createdAt: Date
  readonly isMine: boolean
  readonly owner: StoredSearchOwner | null
  readonly folderPath: string | null
  readonly mentionNames: readonly string[]
}

export interface MatchedMemoryCandidate extends MemoryCandidate {
  readonly match: SearchMatch | null
}

export function buildVisibleFolderPath(
  folderId: string,
  byId: ReadonlyMap<string, FolderNode>,
  allowedIds?: ReadonlySet<string>,
): string | null {
  const names: string[] = []
  let cursor: string | null = folderId
  const seen = new Set<string>()
  while (cursor !== null && !seen.has(cursor)) {
    if (allowedIds !== undefined && !allowedIds.has(cursor)) {
      break
    }
    seen.add(cursor)
    const node = byId.get(cursor)
    if (node === undefined) {
      break
    }
    names.unshift(node.name)
    cursor = node.parentId
  }
  return names.length === 0 ? null : names.join(' › ')
}

export async function loadMineSearchCandidates(
  prisma: PrismaClient,
  accountId: string,
): Promise<{
  readonly folders: FolderCandidate[]
  readonly memories: MemoryCandidate[]
  readonly folderTree: FolderNode[]
}> {
  const [folderTree, memoryRows] = await Promise.all([
    prisma.folder.findMany({
      where: { accountId },
      select: { id: true, accountId: true, name: true, parentId: true, inheritsAccess: true },
    }),
    prisma.memory.findMany({
      where: { accountId },
      select: {
        id: true,
        accountId: true,
        folderId: true,
        title: true,
        description: true,
        place: true,
        happenedAt: true,
        createdAt: true,
        mentions: {
          where: { mediaId: null },
          select: {
            person: {
              select: {
                fullName: true,
                nickname: true,
                linkedUser: { select: { displayName: true } },
              },
            },
          },
        },
      },
    }),
  ])
  const folderById = new Map(folderTree.map((folder) => [folder.id, folder]))
  const folders: FolderCandidate[] = folderTree.map((folder) => {
    const parent = folder.parentId === null ? undefined : folderById.get(folder.parentId)
    return {
      id: folder.id,
      accountId: folder.accountId,
      name: folder.name,
      parent: parent === undefined ? null : { id: parent.id, name: parent.name },
      visibleChildCount: null,
      isMine: true,
      owner: null,
    }
  })
  const memories: MemoryCandidate[] = memoryRows.map((row) => ({
    id: row.id,
    accountId: row.accountId,
    folderId: row.folderId,
    title: row.title,
    description: row.description,
    place: row.place,
    happenedAt: row.happenedAt,
    createdAt: row.createdAt,
    isMine: true,
    owner: null,
    folderPath: buildVisibleFolderPath(row.folderId, folderById),
    mentionNames: row.mentions
      .flatMap((entry) => [
        entry.person.nickname,
        entry.person.fullName,
        entry.person.linkedUser?.displayName,
      ])
      .filter((name): name is string => name !== null && name !== undefined && name !== ''),
  }))
  return { folders, memories, folderTree }
}

export async function loadSharedSearchCandidates(
  prisma: PrismaClient,
  viewerUserId: string,
  viewerAccountId: string,
): Promise<{
  readonly folders: FolderCandidate[]
  readonly memories: MemoryCandidate[]
}> {
  const linkedPersons = await prisma.person.findMany({
    where: { linkedUserId: viewerUserId, accountId: { not: viewerAccountId } },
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
  const validPersons = linkedPersons.flatMap((person) => {
    const ownerUser = person.account.members[0]?.user
    if (ownerUser === undefined) {
      return []
    }
    return [{ person, ownerUser, tagIds: new Set(person.tags.map((entry) => entry.tagId)) }]
  })
  if (validPersons.length === 0) {
    return { folders: [], memories: [] }
  }

  const ownerUserIds = validPersons.map((entry) => entry.ownerUser.id)
  const accountIds = validPersons.map((entry) => entry.person.accountId)
  const personIds = validPersons.map((entry) => entry.person.id)
  const allTagIds = [...new Set(validPersons.flatMap((entry) => [...entry.tagIds]))]

  const [myLabels, allGrants] = await Promise.all([
    prisma.person.findMany({
      where: { accountId: viewerAccountId, linkedUserId: { in: ownerUserIds } },
      select: { linkedUserId: true, relationship: true, fullName: true, nickname: true },
    }),
    prisma.accessGrant.findMany({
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
      },
    }),
  ])

  const labelByUserId = new Map<string, string | null>()
  for (const row of myLabels) {
    if (row.linkedUserId !== null) {
      labelByUserId.set(row.linkedUserId, row.relationship ?? row.nickname ?? row.fullName ?? null)
    }
  }

  const grantsByAccount = new Map<string, (typeof allGrants)[number][]>()
  for (const grant of allGrants) {
    const bucket = grantsByAccount.get(grant.accountId) ?? []
    bucket.push(grant)
    grantsByAccount.set(grant.accountId, bucket)
  }

  const activeAccounts = validPersons.map((entry) => {
    const matchingGrants = (grantsByAccount.get(entry.person.accountId) ?? []).filter(
      (grant) =>
        grant.personId === entry.person.id ||
        (grant.tagId !== null && entry.tagIds.has(grant.tagId)),
    )
    const grantedFolderIds = new Set<string>()
    const directMemoryIds = new Set<string>()
    const directContributeIds = new Set<string>()
    for (const grant of matchingGrants) {
      if (grant.folderId !== null) {
        grantedFolderIds.add(grant.folderId)
      }
      if (grant.memoryId !== null) {
        directMemoryIds.add(grant.memoryId)
        if (grant.level === 'contribute') {
          directContributeIds.add(grant.memoryId)
        }
      }
    }
    const owner: StoredSearchOwner = {
      userId: entry.ownerUser.id,
      displayName: entry.ownerUser.displayName,
      username: entry.ownerUser.username,
      avatarPath: entry.ownerUser.avatarPath,
      myLabel: labelByUserId.get(entry.ownerUser.id) ?? null,
    }
    return {
      accountId: entry.person.accountId,
      owner,
      grantedFolderIds,
      directMemoryIds,
      directContributeIds,
    }
  })

  const accountsWithFolderGrants = activeAccounts
    .filter((entry) => entry.grantedFolderIds.size > 0)
    .map((entry) => entry.accountId)

  const sharedFoldersRaw =
    accountsWithFolderGrants.length === 0
      ? []
      : await prisma.folder.findMany({
          where: { accountId: { in: accountsWithFolderGrants } },
          select: { id: true, accountId: true, name: true, parentId: true, inheritsAccess: true },
        })

  const foldersByAccount = new Map<string, FolderNode[]>()
  for (const folder of sharedFoldersRaw) {
    const bucket = foldersByAccount.get(folder.accountId) ?? []
    bucket.push(folder)
    foldersByAccount.set(folder.accountId, bucket)
  }

  const ownerByAccount = new Map<string, StoredSearchOwner>()
  const folderMapByAccount = new Map<string, Map<string, FolderNode>>()
  const accessibleFoldersByAccount = new Map<string, Set<string>>()
  const directAnyByAccount = new Map<string, Set<string>>()
  const directContributeByAccount = new Map<string, Set<string>>()
  const folderCandidates: FolderCandidate[] = []
  const memoryFilters: Prisma.MemoryWhereInput[] = []

  for (const account of activeAccounts) {
    ownerByAccount.set(account.accountId, account.owner)
    directAnyByAccount.set(account.accountId, account.directMemoryIds)
    directContributeByAccount.set(account.accountId, account.directContributeIds)
    const nodes = foldersByAccount.get(account.accountId) ?? []
    const nodeById = new Map(nodes.map((node) => [node.id, node]))
    folderMapByAccount.set(account.accountId, nodeById)

    const accessibleFolderIds = expandInheritingFolders(account.grantedFolderIds, nodes)
    accessibleFoldersByAccount.set(account.accountId, accessibleFolderIds)

    const visibleChildrenByParent = new Map<string, number>()
    for (const folderId of accessibleFolderIds) {
      const node = nodeById.get(folderId)
      if (node?.parentId !== null && node?.parentId !== undefined) {
        if (accessibleFolderIds.has(node.parentId)) {
          visibleChildrenByParent.set(
            node.parentId,
            (visibleChildrenByParent.get(node.parentId) ?? 0) + 1,
          )
        }
      }
    }

    for (const folderId of accessibleFolderIds) {
      const node = nodeById.get(folderId)
      if (node === undefined) {
        continue
      }
      const parentNode =
        node.parentId !== null && accessibleFolderIds.has(node.parentId)
          ? nodeById.get(node.parentId)
          : undefined
      folderCandidates.push({
        id: node.id,
        accountId: account.accountId,
        name: node.name,
        parent: parentNode === undefined ? null : { id: parentNode.id, name: parentNode.name },
        visibleChildCount: visibleChildrenByParent.get(node.id) ?? 0,
        isMine: false,
        owner: account.owner,
      })
    }

    const orClauses: Prisma.MemoryWhereInput[] = [
      { viewMode: 'contacts' },
      { uploadMode: 'contacts' },
    ]
    if (account.directMemoryIds.size > 0) {
      orClauses.push({ id: { in: [...account.directMemoryIds] } })
    }
    if (accessibleFolderIds.size > 0) {
      orClauses.push({ folderId: { in: [...accessibleFolderIds] }, viewMode: 'inherit' })
    }
    memoryFilters.push({ accountId: account.accountId, OR: orClauses })
  }

  const memoryRows =
    memoryFilters.length === 0
      ? []
      : await prisma.memory.findMany({
          where: { OR: memoryFilters },
          select: {
            id: true,
            accountId: true,
            folderId: true,
            title: true,
            description: true,
            place: true,
            happenedAt: true,
            viewMode: true,
            uploadMode: true,
            createdAt: true,
          },
        })

  const memoryCandidates: MemoryCandidate[] = memoryRows.flatMap((row) => {
    const owner = ownerByAccount.get(row.accountId)
    if (owner === undefined) {
      return []
    }
    const accessible = accessibleFoldersByAccount.get(row.accountId) ?? new Set<string>()
    const directAny = directAnyByAccount.get(row.accountId) ?? new Set<string>()
    const directContrib = directContributeByAccount.get(row.accountId) ?? new Set<string>()
    const canUpload =
      row.uploadMode === 'contacts' || (row.uploadMode === 'selected' && directContrib.has(row.id))
    const canView =
      canUpload ||
      row.viewMode === 'contacts' ||
      (row.viewMode === 'selected' && directAny.has(row.id)) ||
      (row.viewMode === 'inherit' && (accessible.has(row.folderId) || directAny.has(row.id)))
    if (!canView) {
      return []
    }
    const nodeById = folderMapByAccount.get(row.accountId) ?? new Map<string, FolderNode>()
    return [
      {
        id: row.id,
        accountId: row.accountId,
        folderId: row.folderId,
        title: row.title,
        description: row.description,
        place: row.place,
        happenedAt: row.happenedAt,
        createdAt: row.createdAt,
        isMine: false,
        owner,
        folderPath: buildVisibleFolderPath(row.folderId, nodeById, accessible),
        mentionNames: [],
      },
    ]
  })

  return { folders: folderCandidates, memories: memoryCandidates }
}
