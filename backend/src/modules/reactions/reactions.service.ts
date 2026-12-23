import type { AccessResolver } from '../../shared/access/access-resolver'
import { AppError } from '../../shared/errors/app-error'
import { logger, serializeError } from '../../shared/logger/logger'
import {
  NOOP_NOTIFICATIONS_PUBLISHER,
  type NotificationsPublisher,
} from '../../shared/notifications/notifications-publisher'
import {
  applyViewerOverride,
  EMPTY_VIEWER_IDENTITY_RESOLVER,
  EMPTY_VIEWER_OVERRIDES,
  type ViewerIdentityResolver,
} from '../../shared/persons/viewer-identity-resolver'
import type { ReactionCountsByKind, ReactionKindValue } from '../../shared/reactions/reaction-kinds'
import { AVATAR_READ_URL_TTL_SECONDS } from '../../shared/storage/avatar'
import type { FileStorage } from '../../shared/storage/file-storage'
import type { ReactionsRepository } from './reactions.repository'

export const LIKES_DEFAULT_LIMIT = 20
export const LIKES_MAX_LIMIT = 50

export interface LikeStateResult {
  readonly likeCount: number
  readonly likedByMe: boolean
  readonly myReaction: ReactionKindValue | null
  readonly reactionCounts: ReactionCountsByKind
}

export interface SetLikeRepositoryResult extends LikeStateResult {
  readonly created: boolean
}

export interface ListLikesQuery {
  readonly mediaId?: string | undefined
  readonly kind?: ReactionKindValue | undefined
  readonly cursor?: string | undefined
  readonly limit: number
}

export interface StoredLikePerson {
  readonly id: string
  readonly userId: string
  readonly displayName: string
  readonly username: string
  readonly avatarPath: string | null
  readonly kind: ReactionKindValue
  readonly createdAt: string
}

export interface LikePerson {
  readonly userId: string
  readonly displayName: string
  readonly username: string
  readonly avatarUrl: string | null
  readonly kind: ReactionKindValue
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
    private readonly notifications: NotificationsPublisher = NOOP_NOTIFICATIONS_PUBLISHER,
  ) {}

  async setMemoryReaction(
    userId: string,
    memoryId: string,
    kind: ReactionKindValue | null,
  ): Promise<LikeStateResult> {
    const access = await this.accessResolver.resolveMemory(userId, memoryId)
    if (access === null) {
      throw new AppError('NOT_FOUND', { resource: 'memory' })
    }
    const result = await this.repository.setMemoryReaction(memoryId, userId, kind)
    if (kind !== null && result.created) {
      await this.notifyRecipients({
        accountId: access.accountId,
        actorUserId: userId,
        memoryId,
        mediaId: null,
        mediaUploaderUserId: null,
        reactionKind: kind,
      })
    }
    return {
      likeCount: result.likeCount,
      likedByMe: result.likedByMe,
      myReaction: result.myReaction,
      reactionCounts: result.reactionCounts,
    }
  }

  async setMediaReaction(
    userId: string,
    mediaId: string,
    kind: ReactionKindValue | null,
  ): Promise<LikeStateResult> {
    const target = await this.repository.findReadyMediaTarget(mediaId)
    if (target === null) {
      throw new AppError('NOT_FOUND', { resource: 'media' })
    }
    const access = await this.accessResolver.resolveMemory(userId, target.memoryId)
    if (access === null) {
      throw new AppError('NOT_FOUND', { resource: 'media' })
    }
    const result = await this.repository.setMediaReaction(target.memoryId, mediaId, userId, kind)
    if (kind !== null && result.created) {
      await this.notifyRecipients({
        accountId: access.accountId,
        actorUserId: userId,
        memoryId: target.memoryId,
        mediaId,
        mediaUploaderUserId: target.uploadedByUserId,
        reactionKind: kind,
      })
    }
    return {
      likeCount: result.likeCount,
      likedByMe: result.likedByMe,
      myReaction: result.myReaction,
      reactionCounts: result.reactionCounts,
    }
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
      const target = await this.repository.findReadyMediaTarget(query.mediaId)
      if (target?.memoryId !== memoryId) {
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
          kind: item.kind,
          createdAt: item.createdAt,
        }
      }),
      nextCursor: result.nextCursor,
    }
  }

  private async notifyRecipients(params: {
    readonly accountId: string
    readonly actorUserId: string
    readonly memoryId: string
    readonly mediaId: string | null
    readonly mediaUploaderUserId: string | null
    readonly reactionKind: ReactionKindValue
  }): Promise<void> {
    try {
      const memberIds = await this.repository.listAccountMemberIds(params.accountId)
      const recipients = new Set<string>(memberIds)
      if (
        params.mediaUploaderUserId !== null &&
        params.mediaUploaderUserId !== params.actorUserId &&
        !recipients.has(params.mediaUploaderUserId)
      ) {
        const uploaderAccess = await this.accessResolver.resolveMemory(
          params.mediaUploaderUserId,
          params.memoryId,
        )
        if (uploaderAccess !== null) {
          recipients.add(params.mediaUploaderUserId)
        }
      }
      recipients.delete(params.actorUserId)
      await Promise.all(
        [...recipients].map((recipientId) =>
          this.notifications.publish({
            type: 'memory_liked',
            userId: recipientId,
            actorUserId: params.actorUserId,
            memoryId: params.memoryId,
            mediaId: params.mediaId,
            reactionKind: params.reactionKind,
          }),
        ),
      )
    } catch (error: unknown) {
      logger.warn('Failed to notify memory recipients about new like', {
        memoryId: params.memoryId,
        mediaId: params.mediaId,
        error: serializeError(error),
      })
    }
  }
}
