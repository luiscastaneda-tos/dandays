import type { AccessResolver } from '../../shared/access/access-resolver'
import { AppError } from '../../shared/errors/app-error'
import {
  applyViewerOverride,
  EMPTY_VIEWER_IDENTITY_RESOLVER,
  EMPTY_VIEWER_OVERRIDES,
  type ViewerIdentityResolver,
} from '../../shared/persons/viewer-identity-resolver'
import { AVATAR_READ_URL_TTL_SECONDS } from '../../shared/storage/avatar'
import type { FileStorage } from '../../shared/storage/file-storage'
import type { ReactionsRepository } from './reactions.repository'

export const LIKES_DEFAULT_LIMIT = 20
export const LIKES_MAX_LIMIT = 50

export interface LikeStateResult {
  readonly likeCount: number
  readonly likedByMe: boolean
}

export interface ListLikesQuery {
  readonly mediaId?: string | undefined
  readonly cursor?: string | undefined
  readonly limit: number
}

export interface StoredLikePerson {
  readonly id: string
  readonly userId: string
  readonly displayName: string
  readonly username: string
  readonly avatarPath: string | null
  readonly createdAt: string
}

export interface LikePerson {
  readonly userId: string
  readonly displayName: string
  readonly username: string
  readonly avatarUrl: string | null
  readonly createdAt: string
}

export interface StoredListLikesResult {
  readonly items: readonly StoredLikePerson[]
  readonly nextCursor: string | null
}

export interface ListLikesResult {
  readonly items: readonly LikePerson[]
  readonly nextCursor: string | null
}

export class ReactionsService {
  constructor(
    private readonly repository: ReactionsRepository,
    private readonly accessResolver: AccessResolver,
    private readonly avatars: FileStorage,
    private readonly identityResolver: ViewerIdentityResolver = EMPTY_VIEWER_IDENTITY_RESOLVER,
  ) {}

  async setMemoryLike(userId: string, memoryId: string, liked: boolean): Promise<LikeStateResult> {
    const access = await this.accessResolver.resolveMemory(userId, memoryId)
    if (access === null) {
      throw new AppError('NOT_FOUND', { resource: 'memory' })
    }
    return await this.repository.setMemoryLike(memoryId, userId, liked)
  }

  async setMediaLike(userId: string, mediaId: string, liked: boolean): Promise<LikeStateResult> {
    const memoryId = await this.repository.findReadyMediaMemoryId(mediaId)
    if (memoryId === null) {
      throw new AppError('NOT_FOUND', { resource: 'media' })
    }
    const access = await this.accessResolver.resolveMemory(userId, memoryId)
    if (access === null) {
      throw new AppError('NOT_FOUND', { resource: 'media' })
    }
    return await this.repository.setMediaLike(memoryId, mediaId, userId, liked)
  }

  async listLikes(
    userId: string,
    memoryId: string,
    query: ListLikesQuery,
    viewerAccountId?: string,
  ): Promise<ListLikesResult> {
    const access = await this.accessResolver.resolveMemory(userId, memoryId)
    if (access === null) {
      throw new AppError('NOT_FOUND', { resource: 'memory' })
    }
    if (query.mediaId !== undefined) {
      const ownerMemoryId = await this.repository.findReadyMediaMemoryId(query.mediaId)
      if (ownerMemoryId !== memoryId) {
        throw new AppError('NOT_FOUND', { resource: 'media' })
      }
    }
    const result = await this.repository.listLikes(memoryId, query)
    const otherUserIds = result.items.map((item) => item.userId).filter((id) => id !== userId)
    const overrides =
      viewerAccountId === undefined
        ? EMPTY_VIEWER_OVERRIDES
        : await this.identityResolver.findOverridesByAccount(viewerAccountId, otherUserIds)
    const resolvedItems = result.items.map((item) =>
      item.userId === userId
        ? { displayName: item.displayName, avatarPath: item.avatarPath }
        : applyViewerOverride(item, overrides.get(item.userId)),
    )
    const avatarPaths = resolvedItems
      .map((item) => item.avatarPath)
      .filter((path): path is string => path !== null)
    const signedUrls = await this.avatars.createSignedReadUrls(
      avatarPaths,
      AVATAR_READ_URL_TTL_SECONDS,
    )
    return {
      items: result.items.map((item, index) => {
        const identity = resolvedItems[index] ?? {
          displayName: item.displayName,
          avatarPath: item.avatarPath,
        }
        return {
          userId: item.userId,
          displayName: identity.displayName,
          username: item.username,
          avatarUrl:
            identity.avatarPath === null ? null : (signedUrls.get(identity.avatarPath) ?? null),
          createdAt: item.createdAt,
        }
      }),
      nextCursor: result.nextCursor,
    }
  }
}
