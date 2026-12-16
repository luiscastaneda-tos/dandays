import type { PrismaClient } from '../../../generated/prisma/client'
import { containsNormalized, matchMemoryCandidate, normalizeSearchText } from '../search-matcher'
import type { SearchRepository, SearchRepositoryParams } from '../search.repository'
import { SEARCH_MAX_FOLDERS, type StoredSearchResult } from '../search.types'
import {
  loadMineSearchCandidates,
  loadSharedSearchCandidates,
  type FolderCandidate,
  type FolderNode,
  type MatchedMemoryCandidate,
  type MemoryCandidate,
} from './prisma-search-candidates'
import { hydrateSearchPage } from './prisma-search-hydrate'

function compareMemories(a: MatchedMemoryCandidate, b: MatchedMemoryCandidate): number {
  const aHappened = a.happenedAt?.getTime() ?? null
  const bHappened = b.happenedAt?.getTime() ?? null
  if (aHappened !== null && bHappened === null) {
    return -1
  }
  if (aHappened === null && bHappened !== null) {
    return 1
  }
  if (aHappened !== null && bHappened !== null && aHappened !== bHappened) {
    return bHappened - aHappened
  }
  const aCreated = a.createdAt.getTime()
  const bCreated = b.createdAt.getTime()
  if (aCreated !== bCreated) {
    return bCreated - aCreated
  }
  return b.id.localeCompare(a.id)
}

export class PrismaSearchRepository implements SearchRepository {
  constructor(private readonly prisma: PrismaClient) {}

  async search(params: SearchRepositoryParams): Promise<StoredSearchResult> {
    const normalizedQuery = normalizeSearchText(params.query)
    const needMine = params.scope === 'all' || params.scope === 'mine'
    const needShared = params.scope === 'all' || params.scope === 'shared'

    const [mineData, sharedData] = await Promise.all([
      needMine
        ? loadMineSearchCandidates(this.prisma, params.viewerAccountId)
        : Promise.resolve({
            folders: [] as FolderCandidate[],
            memories: [] as MemoryCandidate[],
            folderTree: [] as FolderNode[],
          }),
      needShared
        ? loadSharedSearchCandidates(this.prisma, params.viewerUserId, params.viewerAccountId)
        : Promise.resolve({
            folders: [] as FolderCandidate[],
            memories: [] as MemoryCandidate[],
          }),
    ])

    const allFolderCandidates = [...mineData.folders, ...sharedData.folders]
    const allMemoryCandidates = [...mineData.memories, ...sharedData.memories]

    const matchedFolders =
      params.cursor === undefined
        ? allFolderCandidates
            .filter((folder) => containsNormalized(folder.name, normalizedQuery))
            .sort((a, b) => a.name.localeCompare(b.name, 'es') || a.id.localeCompare(b.id))
        : []

    const matchedMemories: MatchedMemoryCandidate[] = []
    for (const candidate of allMemoryCandidates) {
      const outcome = matchMemoryCandidate(candidate, normalizedQuery)
      if (outcome.matched) {
        matchedMemories.push({ ...candidate, match: outcome.match })
      }
    }
    matchedMemories.sort(compareMemories)

    let otherScopeHasResults = false
    if (
      params.scope !== 'all' &&
      params.cursor === undefined &&
      matchedFolders.length === 0 &&
      matchedMemories.length === 0
    ) {
      otherScopeHasResults = await this.hasMatchesInOppositeScope(
        params.viewerUserId,
        params.viewerAccountId,
        params.scope,
        normalizedQuery,
      )
    }

    const hasMoreFolders = matchedFolders.length > SEARCH_MAX_FOLDERS
    const pageFolders = hasMoreFolders
      ? matchedFolders.slice(0, SEARCH_MAX_FOLDERS)
      : matchedFolders

    let startIndex = 0
    let cursorMissing = false
    if (params.cursor !== undefined) {
      const idx = matchedMemories.findIndex((item) => item.id === params.cursor)
      if (idx >= 0) {
        startIndex = idx + 1
      } else {
        cursorMissing = true
      }
    }
    const memorySlice = cursorMissing
      ? []
      : matchedMemories.slice(startIndex, startIndex + params.limit + 1)
    const hasMoreMemories = memorySlice.length > params.limit
    const pageMemories = hasMoreMemories ? memorySlice.slice(0, params.limit) : memorySlice
    const nextCursor = hasMoreMemories ? (pageMemories.at(-1)?.id ?? null) : null

    const ownFolderTree =
      mineData.folderTree.length > 0
        ? mineData.folderTree
        : pageFolders.some((f) => f.isMine) || pageMemories.some((m) => m.isMine)
          ? await this.prisma.folder.findMany({
              where: { accountId: params.viewerAccountId },
              select: {
                id: true,
                accountId: true,
                name: true,
                parentId: true,
                inheritsAccess: true,
              },
            })
          : []

    const hydrated = await hydrateSearchPage(
      this.prisma,
      params.viewerAccountId,
      pageFolders,
      pageMemories,
      ownFolderTree,
    )

    return {
      folders: {
        items: hydrated.folders,
        hasMore: hasMoreFolders,
      },
      memories: {
        items: hydrated.memories,
        nextCursor,
      },
      otherScopeHasResults,
    }
  }

  private async hasMatchesInOppositeScope(
    viewerUserId: string,
    viewerAccountId: string,
    currentScope: 'mine' | 'shared',
    normalizedQuery: string,
  ): Promise<boolean> {
    const other =
      currentScope === 'mine'
        ? await loadSharedSearchCandidates(this.prisma, viewerUserId, viewerAccountId)
        : await loadMineSearchCandidates(this.prisma, viewerAccountId)
    if (other.folders.some((folder) => containsNormalized(folder.name, normalizedQuery))) {
      return true
    }
    return other.memories.some((memory) => matchMemoryCandidate(memory, normalizedQuery).matched)
  }
}
