import { AppError } from '../../shared/errors/app-error'
import {
  applyViewerOverride,
  EMPTY_VIEWER_IDENTITY_RESOLVER,
  type ViewerIdentityResolver,
} from '../../shared/persons/viewer-identity-resolver'
import { AVATAR_READ_URL_TTL_SECONDS } from '../../shared/storage/avatar'
import type { FileStorage } from '../../shared/storage/file-storage'
import { buildMemoryExcerpt, MEDIA_READ_URL_TTL_SECONDS } from '../../shared/storage/media-rules'
import type { SharedRepository } from './shared.repository'

export const SHARED_GROUPS_DEFAULT_LIMIT = 10
export const SHARED_GROUPS_MAX_LIMIT = 30
export const SHARED_OWNER_DEFAULT_LIMIT = 20
export const SHARED_OWNER_MAX_LIMIT = 50

export interface StoredSharedCover {
  readonly mediaId: string | null
  readonly storageKey: string
  readonly isAuto: boolean
}

export interface SharedCover {
  readonly mediaId: string | null
  readonly url: string | null
  readonly isAuto: boolean
}

export interface StoredSharedOwner {
  readonly userId: string
  readonly displayName: string
  readonly username: string
  readonly avatarPath: string | null
  readonly myLabel: string | null
}

export interface SharedOwner {
  readonly userId: string
  readonly displayName: string
  readonly username: string
  readonly avatarUrl: string | null
  readonly myLabel: string | null
}

export type StoredSharedItem =
  | {
      readonly id: string
      readonly type: 'folder'
      readonly folder: {
        readonly id: string
        readonly name: string
        readonly memoryCount: number
        readonly folderCount: number
        readonly cover: StoredSharedCover | null
      }
      readonly myLevel: 'comment'
    }
  | {
      readonly id: string
      readonly type: 'memory'
      readonly memory: {
        readonly id: string
        readonly title: string
        readonly description: string | null
        readonly happenedAt: string | null
        readonly place: string | null
        readonly folder: { readonly id: string; readonly path: string | null }
        readonly cover: StoredSharedCover | null
        readonly counts: {
          readonly photos: number
          readonly videos: number
          readonly audios: number
          readonly comments: number
          readonly likes: number
        }
        readonly createdAt: string
      }
      readonly myLevel: 'comment' | 'contribute'
    }

export type SharedItem =
  | {
      readonly type: 'folder'
      readonly folder: {
        readonly id: string
        readonly name: string
        readonly memoryCount: number
        readonly folderCount: number
        readonly cover: SharedCover | null
      }
      readonly myLevel: 'comment'
    }
  | {
      readonly type: 'memory'
      readonly memory: {
        readonly id: string
        readonly title: string
        readonly excerpt: string | null
        readonly happenedAt: string | null
        readonly happenedAtIsEstimated: boolean
        readonly place: string | null
        readonly folder: { readonly id: string; readonly path: string | null }
        readonly cover: SharedCover | null
        readonly counts: {
          readonly photos: number
          readonly videos: number
          readonly audios: number
          readonly comments: number
          readonly likes: number
        }
        readonly createdAt: string
      }
      readonly myLevel: 'comment' | 'contribute'
    }

export interface StoredSharedOwnerGroup {
  readonly owner: StoredSharedOwner
  readonly folderCount: number
  readonly memoryCount: number
  readonly items: readonly StoredSharedItem[]
}

export interface SharedOwnerGroup {
  readonly owner: SharedOwner
  readonly folderCount: number
  readonly memoryCount: number
  readonly items: readonly SharedItem[]
}

export interface StoredSharedGroupsResult {
  readonly groups: readonly StoredSharedOwnerGroup[]
  readonly nextCursor: string | null
}

export interface SharedGroupsResult {
  readonly groups: readonly SharedOwnerGroup[]
  readonly nextCursor: string | null
}

export interface StoredSharedByOwnerResult {
  readonly owner: StoredSharedOwner
  readonly folderCount: number
  readonly memoryCount: number
  readonly items: readonly StoredSharedItem[]
  readonly nextCursor: string | null
}

export interface SharedByOwnerResult {
  readonly owner: SharedOwner
  readonly folderCount: number
  readonly memoryCount: number
  readonly items: readonly SharedItem[]
  readonly nextCursor: string | null
}

function collectMediaKeys(items: readonly StoredSharedItem[]): string[] {
  const keys: string[] = []
  for (const item of items) {
    const cover = item.type === 'folder' ? item.folder.cover : item.memory.cover
    if (cover !== null) {
      keys.push(cover.storageKey)
    }
  }
  return keys
}

function hydrateItem(item: StoredSharedItem, mediaUrls: ReadonlyMap<string, string>): SharedItem {
  if (item.type === 'folder') {
    return {
      type: 'folder',
      folder: {
        id: item.folder.id,
        name: item.folder.name,
        memoryCount: item.folder.memoryCount,
        folderCount: item.folder.folderCount,
        cover:
          item.folder.cover === null
            ? null
            : {
                mediaId: item.folder.cover.mediaId,
                url: mediaUrls.get(item.folder.cover.storageKey) ?? null,
                isAuto: item.folder.cover.isAuto,
              },
      },
      myLevel: item.myLevel,
    }
  }
  return {
    type: 'memory',
    memory: {
      id: item.memory.id,
      title: item.memory.title,
      excerpt: buildMemoryExcerpt(item.memory.description),
      happenedAt: item.memory.happenedAt,
      happenedAtIsEstimated: item.memory.happenedAt === null,
      place: item.memory.place,
      folder: item.memory.folder,
      cover:
        item.memory.cover === null
          ? null
          : {
              mediaId: item.memory.cover.mediaId,
              url: mediaUrls.get(item.memory.cover.storageKey) ?? null,
              isAuto: item.memory.cover.isAuto,
            },
      counts: item.memory.counts,
      createdAt: item.memory.createdAt,
    },
    myLevel: item.myLevel,
  }
}

export class SharedService {
  constructor(
    private readonly repository: SharedRepository,
    private readonly memoriesStorage: FileStorage,
    private readonly avatarsStorage: FileStorage,
    private readonly identityResolver: ViewerIdentityResolver = EMPTY_VIEWER_IDENTITY_RESOLVER,
  ) {}

  async listGroups(
    viewerUserId: string,
    viewerAccountId: string,
    query: { readonly limit: number; readonly cursor?: string | undefined },
  ): Promise<SharedGroupsResult> {
    const stored = await this.repository.listGroups({
      viewerUserId,
      viewerAccountId,
      limit: query.limit,
      cursor: query.cursor,
    })
    const ownerUserIds = stored.groups.map((group) => group.owner.userId)
    const overrides = await this.identityResolver.findOverridesByAccount(
      viewerAccountId,
      ownerUserIds,
    )
    const resolvedOwners = stored.groups.map((group) =>
      applyViewerOverride(group.owner, overrides.get(group.owner.userId)),
    )
    const avatarPaths = resolvedOwners
      .map((owner) => owner.avatarPath)
      .filter((path): path is string => path !== null)
    const mediaKeys = stored.groups.flatMap((group) => collectMediaKeys(group.items))
    const [avatarUrls, mediaUrls] = await Promise.all([
      this.avatarsStorage.createSignedReadUrls(avatarPaths, AVATAR_READ_URL_TTL_SECONDS),
      this.memoriesStorage.createSignedReadUrls(mediaKeys, MEDIA_READ_URL_TTL_SECONDS),
    ])
    return {
      groups: stored.groups.map((group, index) => {
        const identity = resolvedOwners[index] ?? {
          displayName: group.owner.displayName,
          avatarPath: group.owner.avatarPath,
        }
        return {
          owner: {
            userId: group.owner.userId,
            displayName: identity.displayName,
            username: group.owner.username,
            avatarUrl:
              identity.avatarPath === null ? null : (avatarUrls.get(identity.avatarPath) ?? null),
            myLabel: group.owner.myLabel === identity.displayName ? null : group.owner.myLabel,
          },
          folderCount: group.folderCount,
          memoryCount: group.memoryCount,
          items: group.items.map((item) => hydrateItem(item, mediaUrls)),
        }
      }),
      nextCursor: stored.nextCursor,
    }
  }

  async listByOwner(
    viewerUserId: string,
    viewerAccountId: string,
    ownerUserId: string,
    query: { readonly limit: number; readonly cursor?: string | undefined },
  ): Promise<SharedByOwnerResult> {
    const stored = await this.repository.listByOwner({
      viewerUserId,
      viewerAccountId,
      ownerUserId,
      limit: query.limit,
      cursor: query.cursor,
    })
    if (stored === null) {
      throw new AppError('NOT_FOUND', { resource: 'shared_owner' })
    }
    const overrides = await this.identityResolver.findOverridesByAccount(viewerAccountId, [
      stored.owner.userId,
    ])
    const identity = applyViewerOverride(stored.owner, overrides.get(stored.owner.userId))
    const [avatarUrl, mediaUrls] = await Promise.all([
      identity.avatarPath === null
        ? Promise.resolve(null)
        : this.avatarsStorage.createSignedReadUrl(identity.avatarPath, AVATAR_READ_URL_TTL_SECONDS),
      this.memoriesStorage.createSignedReadUrls(
        collectMediaKeys(stored.items),
        MEDIA_READ_URL_TTL_SECONDS,
      ),
    ])
    return {
      owner: {
        userId: stored.owner.userId,
        displayName: identity.displayName,
        username: stored.owner.username,
        avatarUrl,
        myLabel: stored.owner.myLabel === identity.displayName ? null : stored.owner.myLabel,
      },
      folderCount: stored.folderCount,
      memoryCount: stored.memoryCount,
      items: stored.items.map((item) => hydrateItem(item, mediaUrls)),
      nextCursor: stored.nextCursor,
    }
  }
}
