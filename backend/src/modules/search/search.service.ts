import {
  applyViewerOverride,
  EMPTY_VIEWER_IDENTITY_RESOLVER,
  type ViewerIdentityResolver,
} from '../../shared/persons/viewer-identity-resolver'
import { AVATAR_READ_URL_TTL_SECONDS } from '../../shared/storage/avatar'
import type { FileStorage } from '../../shared/storage/file-storage'
import { buildMemoryExcerpt, MEDIA_READ_URL_TTL_SECONDS } from '../../shared/storage/media-rules'
import type { SearchRepository } from './search.repository'
import type {
  SearchFolderItem,
  SearchMemoryItem,
  SearchOwner,
  SearchQueryInput,
  SearchResult,
  StoredSearchOwner,
} from './search.types'

export class SearchService {
  constructor(
    private readonly repository: SearchRepository,
    private readonly memoriesStorage: FileStorage,
    private readonly avatarsStorage: FileStorage,
    private readonly identityResolver: ViewerIdentityResolver = EMPTY_VIEWER_IDENTITY_RESOLVER,
  ) {}

  async search(
    viewerUserId: string,
    viewerAccountId: string,
    input: SearchQueryInput,
  ): Promise<SearchResult> {
    const query = input.query.trim()
    const stored = await this.repository.search({
      viewerUserId,
      viewerAccountId,
      query,
      scope: input.scope,
      limit: input.limit,
      cursor: input.cursor,
    })

    const ownerUserIds: string[] = []
    for (const folder of stored.folders.items) {
      if (folder.owner !== null && folder.owner.userId !== viewerUserId) {
        ownerUserIds.push(folder.owner.userId)
      }
    }
    for (const memory of stored.memories.items) {
      if (memory.owner !== null && memory.owner.userId !== viewerUserId) {
        ownerUserIds.push(memory.owner.userId)
      }
    }
    const overrides = await this.identityResolver.findOverridesByAccount(
      viewerAccountId,
      ownerUserIds,
    )

    const resolveOwnerIdentity = (owner: StoredSearchOwner) => {
      const resolved =
        owner.userId === viewerUserId
          ? { displayName: owner.displayName, avatarPath: owner.avatarPath }
          : applyViewerOverride(owner, overrides.get(owner.userId))
      return { ...owner, displayName: resolved.displayName, avatarPath: resolved.avatarPath }
    }

    const coverKeys: string[] = []
    const avatarPaths: string[] = []

    const resolvedFolders = stored.folders.items.map((folder) => {
      const owner = folder.owner === null ? null : resolveOwnerIdentity(folder.owner)
      if (folder.cover !== null) {
        coverKeys.push(folder.cover.storageKey)
      }
      if (owner?.avatarPath !== null && owner?.avatarPath !== undefined) {
        avatarPaths.push(owner.avatarPath)
      }
      if (folder.access !== null) {
        for (const person of folder.access.preview) {
          if (person.avatarPath !== null) {
            avatarPaths.push(person.avatarPath)
          }
        }
      }
      return { ...folder, owner }
    })

    const resolvedMemories = stored.memories.items.map((memory) => {
      const owner = memory.owner === null ? null : resolveOwnerIdentity(memory.owner)
      if (memory.card.cover !== null) {
        coverKeys.push(memory.card.cover.storageKey)
      }
      if (owner?.avatarPath !== null && owner?.avatarPath !== undefined) {
        avatarPaths.push(owner.avatarPath)
      }
      if (memory.card.access !== null) {
        for (const person of memory.card.access.preview) {
          if (person.avatarPath !== null) {
            avatarPaths.push(person.avatarPath)
          }
        }
      }
      return { ...memory, owner }
    })

    const [signedCovers, signedAvatars] = await Promise.all([
      this.memoriesStorage.createSignedReadUrls(coverKeys, MEDIA_READ_URL_TTL_SECONDS),
      this.avatarsStorage.createSignedReadUrls(avatarPaths, AVATAR_READ_URL_TTL_SECONDS),
    ])

    const resolveAvatar = (path: string | null): string | null =>
      path === null ? null : (signedAvatars.get(path) ?? null)

    const toSearchOwner = (owner: StoredSearchOwner | null): SearchOwner | null =>
      owner === null
        ? null
        : {
            userId: owner.userId,
            displayName: owner.displayName,
            username: owner.username,
            avatarUrl: resolveAvatar(owner.avatarPath),
            myLabel: owner.myLabel === owner.displayName ? null : owner.myLabel,
          }

    const folders: SearchFolderItem[] = resolvedFolders.map((folder) => ({
      id: folder.id,
      name: folder.name,
      parent: folder.parent,
      memoryCount: folder.memoryCount,
      folderCount: folder.folderCount,
      cover:
        folder.cover === null
          ? null
          : {
              mediaId: folder.cover.mediaId,
              url: signedCovers.get(folder.cover.storageKey) ?? null,
              isAuto: folder.cover.isAuto,
            },
      isMine: folder.isMine,
      owner: toSearchOwner(folder.owner),
      access:
        folder.access === null
          ? null
          : {
              mode: folder.access.mode,
              inheritsAccess: folder.access.inheritsAccess,
              peopleCount: folder.access.peopleCount,
              preview: folder.access.preview.map((person) => ({
                displayName: person.displayName,
                avatarUrl: resolveAvatar(person.avatarPath),
              })),
            },
    }))

    const memories: SearchMemoryItem[] = resolvedMemories.map((memory) => ({
      card: {
        id: memory.card.id,
        title: memory.card.title,
        excerpt: buildMemoryExcerpt(memory.card.description),
        happenedAt: memory.card.happenedAt,
        happenedAtIsEstimated: memory.card.happenedAt === null,
        place: memory.card.place,
        folder: memory.card.folder,
        cover:
          memory.card.cover === null
            ? null
            : {
                mediaId: memory.card.cover.mediaId,
                url: signedCovers.get(memory.card.cover.storageKey) ?? null,
                isAuto: memory.card.cover.isAuto,
              },
        counts: memory.card.counts,
        access:
          memory.card.access === null
            ? null
            : {
                mode: memory.card.access.mode,
                peopleCount: memory.card.access.peopleCount,
                preview: memory.card.access.preview.map((person) => ({
                  displayName: person.displayName,
                  avatarUrl: resolveAvatar(person.avatarPath),
                })),
              },
        createdAt: memory.card.createdAt,
      },
      isMine: memory.isMine,
      owner: toSearchOwner(memory.owner),
      match: memory.match,
    }))

    return {
      query,
      scope: input.scope,
      folders: {
        items: folders,
        hasMore: stored.folders.hasMore,
      },
      memories: {
        items: memories,
        nextCursor: stored.memories.nextCursor,
      },
      otherScopeHasResults: stored.otherScopeHasResults,
    }
  }
}
