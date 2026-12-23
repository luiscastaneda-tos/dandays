import type { PrismaClient } from '../../../generated/prisma/client'
import {
  GRANT_PEOPLE_SELECT,
  indexFolderGrantPeople,
  LINKED_CONTACT_SELECT,
  summarizeOwnFolderAccess,
  summarizeOwnMemoryAccess,
  toLinkedContactSummaries,
  type StoredGrantPreviewPerson,
} from '../../../infra/prisma-access-summary'
import { findFolderAutoCovers } from '../../../infra/prisma-folder-covers'
import { summarizeMemoryMedia } from '../../../shared/storage/media-rules'
import type {
  StoredSearchCover,
  StoredSearchFolderAccess,
  StoredSearchFolderItem,
  StoredSearchMemoryAccess,
  StoredSearchMemoryItem,
} from '../search.types'
import type {
  FolderCandidate,
  FolderNode,
  MatchedMemoryCandidate,
} from './prisma-search-candidates'

function formatDateOnly(date: Date | null): string | null {
  return date === null ? null : date.toISOString().slice(0, 10)
}

type FolderPeopleIndex = ReadonlyMap<string, ReadonlyMap<string, StoredGrantPreviewPerson>>

export async function hydrateSearchPage(
  prisma: PrismaClient,
  viewerAccountId: string,
  folderCandidates: readonly FolderCandidate[],
  memoryCandidates: readonly MatchedMemoryCandidate[],
  ownFolderTree: readonly FolderNode[],
): Promise<{
  readonly folders: readonly StoredSearchFolderItem[]
  readonly memories: readonly StoredSearchMemoryItem[]
}> {
  const ownedFolderIds = folderCandidates
    .filter((folder) => folder.isMine)
    .map((folder) => folder.id)
  const ownedMemories = memoryCandidates
    .filter((memory) => memory.isMine)
    .map((memory) => ({ id: memory.id, folderId: memory.folderId }))

  const needsOwnFolderGrants = ownedFolderIds.length > 0 || ownedMemories.length > 0
  const ownFolderGrants = needsOwnFolderGrants
    ? await prisma.accessGrant.findMany({
        where: { accountId: viewerAccountId, folderId: { not: null } },
        select: { folderId: true, ...GRANT_PEOPLE_SELECT },
      })
    : []

  const ownFolderById = new Map(ownFolderTree.map((folder) => [folder.id, folder]))
  const folderPeople = indexFolderGrantPeople(ownFolderGrants)

  const [folders, memories] = await Promise.all([
    hydrateSearchFolders(prisma, folderCandidates, ownedFolderIds, ownFolderById, folderPeople),
    hydrateSearchMemories(
      prisma,
      viewerAccountId,
      memoryCandidates,
      ownedMemories,
      ownFolderById,
      folderPeople,
    ),
  ])
  return { folders, memories }
}

async function hydrateSearchFolders(
  prisma: PrismaClient,
  candidates: readonly FolderCandidate[],
  ownedFolderIds: readonly string[],
  ownFolderById: ReadonlyMap<string, FolderNode>,
  folderPeople: FolderPeopleIndex,
): Promise<readonly StoredSearchFolderItem[]> {
  if (candidates.length === 0) {
    return []
  }
  const folderIds = candidates.map((folder) => folder.id)
  const rows = await prisma.folder.findMany({
    where: { id: { in: folderIds } },
    select: {
      id: true,
      coverStorageKey: true,
      coverMedia: { select: { id: true, storageKey: true, kind: true, status: true } },
      _count: { select: { children: true, memories: true } },
    },
  })
  const ownerAccessMap: ReadonlyMap<string, StoredSearchFolderAccess> =
    ownedFolderIds.length > 0
      ? summarizeOwnFolderAccess(ownedFolderIds, ownFolderById, folderPeople)
      : new Map()

  const rowById = new Map(rows.map((row) => [row.id, row]))
  const needingAutoCover = rows
    .filter(
      (row) =>
        row.coverStorageKey === null &&
        (row.coverMedia?.kind !== 'photo' || row.coverMedia.status !== 'ready'),
    )
    .map((row) => row.id)
  const autoCovers = await findFolderAutoCovers(prisma, needingAutoCover)

  return candidates.flatMap((candidate): StoredSearchFolderItem[] => {
    const row = rowById.get(candidate.id)
    if (row === undefined) {
      return []
    }
    const explicitCover: StoredSearchCover | null =
      row.coverStorageKey !== null
        ? { mediaId: null, storageKey: row.coverStorageKey, isAuto: false }
        : row.coverMedia?.kind === 'photo' && row.coverMedia.status === 'ready'
          ? { mediaId: row.coverMedia.id, storageKey: row.coverMedia.storageKey, isAuto: false }
          : null
    return [
      {
        id: candidate.id,
        name: candidate.name,
        parent: candidate.parent,
        memoryCount: row._count.memories,
        folderCount: candidate.visibleChildCount ?? row._count.children,
        cover: explicitCover ?? autoCovers.get(candidate.id) ?? null,
        isMine: candidate.isMine,
        owner: candidate.owner,
        access: candidate.isMine ? (ownerAccessMap.get(candidate.id) ?? null) : null,
      },
    ]
  })
}

async function hydrateSearchMemories(
  prisma: PrismaClient,
  viewerAccountId: string,
  candidates: readonly MatchedMemoryCandidate[],
  ownedMemories: readonly { id: string; folderId: string }[],
  ownFolderById: ReadonlyMap<string, FolderNode>,
  folderPeople: FolderPeopleIndex,
): Promise<readonly StoredSearchMemoryItem[]> {
  if (candidates.length === 0) {
    return []
  }
  const memoryIds = candidates.map((memory) => memory.id)
  const ownedMemoryIds = ownedMemories.map((memory) => memory.id)
  const [rows, likeGroups, ownedMemoryGrants, linkedPersons] = await Promise.all([
    prisma.memory.findMany({
      where: { id: { in: memoryIds } },
      select: {
        id: true,
        viewMode: true,
        uploadMode: true,
        coverMediaId: true,
        coverStorageKey: true,
        publicLinks: {
          where: { revokedAt: null },
          take: 1,
          select: { id: true },
        },
        media: {
          where: { status: 'ready' },
          orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
          select: { id: true, kind: true, storageKey: true },
        },
        _count: { select: { comments: true } },
      },
    }),
    prisma.reaction.groupBy({
      by: ['memoryId'],
      where: { memoryId: { in: memoryIds }, mediaId: null },
      _count: { _all: true },
    }),
    ownedMemoryIds.length > 0
      ? prisma.accessGrant.findMany({
          where: { accountId: viewerAccountId, memoryId: { in: ownedMemoryIds } },
          select: { memoryId: true, level: true, ...GRANT_PEOPLE_SELECT },
        })
      : Promise.resolve([]),
    ownedMemoryIds.length > 0
      ? prisma.person.findMany({
          where: { accountId: viewerAccountId, linkedUserId: { not: null } },
          select: LINKED_CONTACT_SELECT,
        })
      : Promise.resolve([]),
  ])

  const rowById = new Map(rows.map((row) => [row.id, row]))
  const ownerAccessMap: ReadonlyMap<string, StoredSearchMemoryAccess> =
    ownedMemories.length > 0
      ? summarizeOwnMemoryAccess(
          ownedMemories.map((memory) => {
            const row = rowById.get(memory.id)
            return {
              ...memory,
              viewMode: row?.viewMode ?? 'inherit',
              uploadMode: row?.uploadMode ?? 'only_me',
              isPublic: (row?.publicLinks.length ?? 0) > 0,
            }
          }),
          ownFolderById,
          folderPeople,
          ownedMemoryGrants,
          toLinkedContactSummaries(linkedPersons),
        )
      : new Map()

  const likesByMemory = new Map(likeGroups.map((group) => [group.memoryId, group._count._all]))

  return candidates.flatMap((candidate): StoredSearchMemoryItem[] => {
    const row = rowById.get(candidate.id)
    if (row === undefined) {
      return []
    }
    const summary = summarizeMemoryMedia(row.media, row.coverMediaId)
    const cover: StoredSearchCover | null =
      row.coverStorageKey !== null
        ? { mediaId: null, storageKey: row.coverStorageKey, isAuto: false }
        : summary.cover
    return [
      {
        card: {
          id: candidate.id,
          title: candidate.title,
          description: candidate.description,
          happenedAt: formatDateOnly(candidate.happenedAt),
          place: candidate.place,
          folder: { id: candidate.folderId, path: candidate.folderPath },
          cover,
          counts: {
            photos: summary.photos,
            videos: summary.videos,
            audios: summary.audios,
            comments: row._count.comments,
            likes: likesByMemory.get(candidate.id) ?? 0,
          },
          access: candidate.isMine ? (ownerAccessMap.get(candidate.id) ?? null) : null,
          createdAt: candidate.createdAt.toISOString(),
        },
        isMine: candidate.isMine,
        owner: candidate.owner,
        match: candidate.match,
      },
    ]
  })
}
