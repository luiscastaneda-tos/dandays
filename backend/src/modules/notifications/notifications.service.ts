import type { AccessResolver } from '../../shared/access/access-resolver'
import { AppError } from '../../shared/errors/app-error'
import type {
  NotificationEvent,
  NotificationsPublisher,
} from '../../shared/notifications/notifications-publisher'
import { computeTheirLabel } from '../../shared/persons/link-label'
import {
  applyViewerAvatarOnly,
  applyViewerOverride,
  EMPTY_VIEWER_IDENTITY_RESOLVER,
  type ViewerIdentityResolver,
} from '../../shared/persons/viewer-identity-resolver'
import { AVATAR_READ_URL_TTL_SECONDS } from '../../shared/storage/avatar'
import type { FileStorage } from '../../shared/storage/file-storage'
import type { ReactionKindValue } from '../../shared/reactions/reaction-kinds'
import type { NotificationsRepository } from './notifications.repository'

export const NOTIFICATIONS_DEFAULT_LIMIT = 20
export const NOTIFICATIONS_MAX_LIMIT = 50
export const MEMORY_MEDIA_GROUP_WINDOW_MS = 60 * 60 * 1000
export const MEMORY_LIKE_DEDUPE_WINDOW_MS = 24 * 60 * 60 * 1000

export type MemoryMediaAddedEvent = Extract<NotificationEvent, { type: 'memory_media_added' }>
export type MemoryLikedEvent = Extract<NotificationEvent, { type: 'memory_liked' }>
export type NotificationMediaKind = 'photo' | 'video' | 'audio'

export type NotificationFilter = 'all' | 'unread' | 'requests'
export type LinkRequestStatusValue = 'pending' | 'accepted' | 'declined' | 'canceled'
export type FamilyInvitationStatusValue = 'pending' | 'accepted' | 'declined' | 'canceled'
export type SubscriptionStatusValue = 'active' | 'past_due' | 'canceled'
export type NotificationKind = NotificationEvent['type']

export interface StoredNotificationActor {
  readonly userId: string
  readonly displayName: string
  readonly username: string
  readonly avatarPath: string | null
}

export interface NotificationActor {
  readonly userId: string
  readonly displayName: string
  readonly username: string
  readonly avatarUrl: string | null
}

export type StoredNotificationTarget =
  | {
      readonly kind: 'link_request'
      readonly linkRequestId: string
      readonly status: LinkRequestStatusValue
      readonly personRelationship: string | null
      readonly personNickname: string | null
    }
  | {
      readonly kind: 'person'
      readonly personId: string
      readonly personDisplayName: string | null
    }
  | {
      readonly kind: 'folder'
      readonly folderId: string
      readonly folderName: string | null
    }
  | {
      readonly kind: 'memory'
      readonly memoryId: string
      readonly memoryTitle: string | null
    }
  | {
      readonly kind: 'memory_media'
      readonly memoryId: string
      readonly memoryTitle: string | null
      readonly photos: number
      readonly videos: number
      readonly audios: number
    }
  | {
      readonly kind: 'memory_activity'
      readonly memoryId: string
      readonly memoryTitle: string | null
      readonly mediaId: string | null
      readonly mediaKind: NotificationMediaKind | null
      readonly available: boolean
      readonly reactionKind?: ReactionKindValue | null
      readonly actorsCount?: number
    }
  | {
      readonly kind: 'family_invitation'
      readonly invitationId: string
      readonly status: FamilyInvitationStatusValue
      readonly planName: string
    }
  | {
      readonly kind: 'membership'
      readonly available: boolean
    }
  | {
      readonly kind: 'billing'
      readonly status: SubscriptionStatusValue
      readonly planName: string
      readonly available: boolean
    }

export type NotificationTarget =
  | {
      readonly kind: 'link_request'
      readonly linkRequestId: string
      readonly status: LinkRequestStatusValue
      readonly theirLabel: string | null
    }
  | {
      readonly kind: 'person'
      readonly personId: string
      readonly personDisplayName: string | null
    }
  | {
      readonly kind: 'folder'
      readonly folderId: string
      readonly folderName: string
    }
  | {
      readonly kind: 'memory'
      readonly memoryId: string
      readonly memoryTitle: string
    }
  | {
      readonly kind: 'memory_media'
      readonly memoryId: string
      readonly memoryTitle: string
      readonly photos: number
      readonly videos: number
      readonly audios: number
    }
  | {
      readonly kind: 'memory_activity'
      readonly memoryId: string
      readonly memoryTitle: string
      readonly mediaId: string | null
      readonly mediaKind: NotificationMediaKind | null
      readonly reactionKind?: ReactionKindValue | null
      readonly actorsCount?: number
    }
  | {
      readonly kind: 'family_invitation'
      readonly invitationId: string
      readonly status: FamilyInvitationStatusValue
      readonly planName: string
    }
  | {
      readonly kind: 'membership'
    }
  | {
      readonly kind: 'billing'
      readonly status: SubscriptionStatusValue
      readonly planName: string
    }
  | {
      readonly kind: 'unavailable'
    }

export interface StoredNotificationItem {
  readonly id: string
  readonly type: NotificationKind
  readonly createdAt: string
  readonly readAt: string | null
  readonly actor: StoredNotificationActor | null
  readonly target: StoredNotificationTarget
}

export interface NotificationItem {
  readonly id: string
  readonly type: NotificationKind
  readonly createdAt: string
  readonly readAt: string | null
  readonly actor: NotificationActor | null
  readonly target: NotificationTarget
}

export interface NotificationCounts {
  readonly unread: number
  readonly pendingRequests: number
  readonly sent: number
}

export interface ListNotificationsQuery {
  readonly filter: NotificationFilter
  readonly limit: number
  readonly cursor?: string | undefined
}

export interface StoredListNotificationsResult {
  readonly recipientDisplayName: string | null
  readonly items: readonly StoredNotificationItem[]
  readonly nextCursor: string | null
  readonly counts: NotificationCounts
}

export interface ListNotificationsResult {
  readonly items: readonly NotificationItem[]
  readonly nextCursor: string | null
  readonly counts: NotificationCounts
}

export class NotificationsService implements NotificationsPublisher {
  constructor(
    private readonly repository: NotificationsRepository,
    private readonly avatars: FileStorage,
    private readonly accessResolver: AccessResolver,
    private readonly identityResolver: ViewerIdentityResolver = EMPTY_VIEWER_IDENTITY_RESOLVER,
  ) {}

  async list(userId: string, query: ListNotificationsQuery): Promise<ListNotificationsResult> {
    const result = await this.repository.listByUser(userId, query)
    const actorIds = result.items
      .map((item) => item.actor?.userId)
      .filter((id): id is string => id !== undefined && id !== userId)
    const overrides = await this.identityResolver.findOverridesByUser(userId, actorIds)

    const resolvedActors = result.items.map((item) => {
      if (item.actor === null) {
        return null
      }
      const override = overrides.get(item.actor.userId)
      if (item.type === 'invitation_received') {
        return { displayName: item.actor.displayName, avatarPath: item.actor.avatarPath }
      }
      if (item.type === 'invitation_accepted') {
        return applyViewerAvatarOnly(item.actor, override)
      }
      return applyViewerOverride(item.actor, override)
    })

    const avatarPaths = resolvedActors.flatMap((actor) =>
      actor?.avatarPath !== null && actor?.avatarPath !== undefined ? [actor.avatarPath] : [],
    )
    const [signedUrls, accessibleFolders, accessibleMemories] = await Promise.all([
      this.avatars.createSignedReadUrls(avatarPaths, AVATAR_READ_URL_TTL_SECONDS),
      this.checkAccessibleFolders(userId, result.items),
      this.checkAccessibleMemories(userId, result.items),
    ])

    return {
      items: result.items.map((item, index) => {
        const resolvedActor = resolvedActors[index] ?? null
        return {
          id: item.id,
          type: item.type,
          createdAt: item.createdAt,
          readAt: item.readAt,
          actor:
            item.actor === null || resolvedActor === null
              ? null
              : {
                  userId: item.actor.userId,
                  displayName: resolvedActor.displayName,
                  username: item.actor.username,
                  avatarUrl:
                    resolvedActor.avatarPath === null
                      ? null
                      : (signedUrls.get(resolvedActor.avatarPath) ?? null),
                },
          target: this.toNotificationTarget(
            item.target,
            result.recipientDisplayName,
            accessibleFolders,
            accessibleMemories,
          ),
        }
      }),
      nextCursor: result.nextCursor,
      counts: result.counts,
    }
  }

  async unreadCount(userId: string): Promise<number> {
    return await this.repository.countUnread(userId)
  }

  async markRead(userId: string, notificationId: string): Promise<void> {
    const found = await this.repository.markRead(userId, notificationId)
    if (!found) {
      throw new AppError('NOT_FOUND', { resource: 'notification' })
    }
  }

  async markAllRead(userId: string): Promise<void> {
    await this.repository.markAllRead(userId)
  }

  async publish(event: NotificationEvent): Promise<void> {
    if (event.type === 'memory_media_added') {
      await this.repository.addToMediaGroup(
        event,
        new Date(Date.now() - MEMORY_MEDIA_GROUP_WINDOW_MS),
      )
      return
    }
    if (event.type === 'memory_liked') {
      await this.repository.createMemoryLikeIfNotRecent(
        event,
        new Date(Date.now() - MEMORY_LIKE_DEDUPE_WINDOW_MS),
      )
      return
    }
    await this.repository.create(event)
  }

  private async checkAccessibleFolders(
    userId: string,
    items: readonly StoredNotificationItem[],
  ): Promise<ReadonlySet<string>> {
    const folderIds = [
      ...new Set(
        items.flatMap((item) =>
          item.target.kind === 'folder' && item.target.folderName !== null
            ? [item.target.folderId]
            : [],
        ),
      ),
    ]
    if (folderIds.length === 0) {
      return new Set()
    }
    const resolved = await Promise.all(
      folderIds.map(async (folderId) => ({
        folderId,
        access: await this.accessResolver.resolveFolder(userId, folderId),
      })),
    )
    return new Set(resolved.filter((entry) => entry.access !== null).map((entry) => entry.folderId))
  }

  private async checkAccessibleMemories(
    userId: string,
    items: readonly StoredNotificationItem[],
  ): Promise<ReadonlySet<string>> {
    const memoryIds = [
      ...new Set(
        items.flatMap((item) => {
          if (item.target.kind === 'memory' || item.target.kind === 'memory_media') {
            return item.target.memoryTitle !== null ? [item.target.memoryId] : []
          }
          if (item.target.kind === 'memory_activity') {
            return item.target.available && item.target.memoryTitle !== null
              ? [item.target.memoryId]
              : []
          }
          return []
        }),
      ),
    ]
    if (memoryIds.length === 0) {
      return new Set()
    }
    const resolved = await Promise.all(
      memoryIds.map(async (memoryId) => ({
        memoryId,
        access: await this.accessResolver.resolveMemory(userId, memoryId),
      })),
    )
    return new Set(resolved.filter((entry) => entry.access !== null).map((entry) => entry.memoryId))
  }

  private toNotificationTarget(
    target: StoredNotificationTarget,
    recipientDisplayName: string | null,
    accessibleFolders: ReadonlySet<string>,
    accessibleMemories: ReadonlySet<string>,
  ): NotificationTarget {
    switch (target.kind) {
      case 'link_request':
        return {
          kind: 'link_request',
          linkRequestId: target.linkRequestId,
          status: target.status,
          theirLabel:
            target.status === 'canceled' &&
            target.personRelationship === null &&
            target.personNickname === null
              ? null
              : computeTheirLabel(
                  { relationship: target.personRelationship, nickname: target.personNickname },
                  recipientDisplayName,
                ),
        }
      case 'person':
        return {
          kind: 'person',
          personId: target.personId,
          personDisplayName: target.personDisplayName,
        }
      case 'folder':
        if (target.folderName === null || !accessibleFolders.has(target.folderId)) {
          return { kind: 'unavailable' }
        }
        return {
          kind: 'folder',
          folderId: target.folderId,
          folderName: target.folderName,
        }
      case 'memory':
        if (target.memoryTitle === null || !accessibleMemories.has(target.memoryId)) {
          return { kind: 'unavailable' }
        }
        return {
          kind: 'memory',
          memoryId: target.memoryId,
          memoryTitle: target.memoryTitle,
        }
      case 'memory_media':
        if (target.memoryTitle === null || !accessibleMemories.has(target.memoryId)) {
          return { kind: 'unavailable' }
        }
        return {
          kind: 'memory_media',
          memoryId: target.memoryId,
          memoryTitle: target.memoryTitle,
          photos: target.photos,
          videos: target.videos,
          audios: target.audios,
        }
      case 'memory_activity':
        if (
          !target.available ||
          target.memoryTitle === null ||
          !accessibleMemories.has(target.memoryId)
        ) {
          return { kind: 'unavailable' }
        }
        return {
          kind: 'memory_activity',
          memoryId: target.memoryId,
          memoryTitle: target.memoryTitle,
          mediaId: target.mediaId,
          mediaKind: target.mediaKind,
          ...(target.reactionKind !== undefined ? { reactionKind: target.reactionKind } : {}),
          ...(target.actorsCount !== undefined ? { actorsCount: target.actorsCount } : {}),
        }
      case 'family_invitation':
        return {
          kind: 'family_invitation',
          invitationId: target.invitationId,
          status: target.status,
          planName: target.planName,
        }
      case 'membership':
        return target.available ? { kind: 'membership' } : { kind: 'unavailable' }
      case 'billing':
        return target.available
          ? { kind: 'billing', status: target.status, planName: target.planName }
          : { kind: 'unavailable' }
    }
  }
}
