import { randomUUID } from 'node:crypto'
import type { AccessResolver } from '../../shared/access/access-resolver'
import type { PlanEntitlements } from '../../shared/entitlements/plan-entitlements'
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
import { AVATAR_READ_URL_TTL_SECONDS } from '../../shared/storage/avatar'
import type { ReactionCountsByKind, ReactionKindValue } from '../../shared/reactions/reaction-kinds'
import type { FileStorage } from '../../shared/storage/file-storage'
import {
  buildMemoryMediaPath,
  extensionForMedia,
  isWithinSizeTolerance,
  MEDIA_MAX_BATCH_FILES,
  MEDIA_MAX_BYTES_BY_KIND,
  MEDIA_READ_URL_TTL_SECONDS,
  type MediaKindValue,
} from '../../shared/storage/media-rules'
import type { MediaRepository } from './media.repository'

export const MEDIA_GALLERY_DEFAULT_LIMIT = 30
export const MEDIA_GALLERY_MAX_LIMIT = 50

export interface UploadFileDescriptor {
  readonly kind: MediaKindValue
  readonly contentType: string
  readonly sizeBytes: number
}

export interface SignedMediaUploadItem {
  readonly mediaId: string
  readonly path: string
  readonly uploadUrl: string
  readonly token: string
}

export interface StoredMediaGalleryItem {
  readonly id: string
  readonly memoryId: string
  readonly kind: MediaKindValue
  readonly storageKey: string
  readonly sizeBytes: number
  readonly status: 'pending' | 'ready'
  readonly uploadedBy: {
    readonly userId: string
    readonly displayName: string
    readonly avatarPath: string | null
  }
  readonly isCover: boolean
  readonly counts: {
    readonly comments: number
    readonly likes: number
  }
  readonly likedByMe: boolean
  readonly myReaction: ReactionKindValue | null
  readonly reactionCounts: ReactionCountsByKind
  readonly createdAt: string
}

export interface MediaGalleryItem {
  readonly id: string
  readonly kind: MediaKindValue
  readonly url: string | null
  readonly uploadedBy: {
    readonly userId: string
    readonly displayName: string
    readonly avatarUrl: string | null
  }
  readonly isCover: boolean
  readonly counts: {
    readonly comments: number
    readonly likes: number
  }
  readonly likedByMe: boolean
  readonly myReaction: ReactionKindValue | null
  readonly reactionCounts: ReactionCountsByKind
  readonly canDelete: boolean
  readonly createdAt: string
}

export interface ListMediaResult {
  readonly items: readonly MediaGalleryItem[]
  readonly nextCursor: string | null
}

export class MediaService {
  constructor(
    private readonly repository: MediaRepository,
    private readonly accessResolver: AccessResolver,
    private readonly plan: PlanEntitlements,
    private readonly memoriesStorage: FileStorage,
    private readonly avatarsStorage: FileStorage,
    private readonly identityResolver: ViewerIdentityResolver = EMPTY_VIEWER_IDENTITY_RESOLVER,
    private readonly notifications: NotificationsPublisher = NOOP_NOTIFICATIONS_PUBLISHER,
  ) {}

  async listForMemory(
    callerUserId: string,
    memoryId: string,
    query: { readonly cursor?: string | undefined; readonly limit: number },
    viewerAccountId?: string,
  ): Promise<ListMediaResult> {
    const access = await this.accessResolver.resolveMemory(callerUserId, memoryId)
    if (access === null) {
      throw new AppError('NOT_FOUND', { resource: 'memory' })
    }
    const stored = await this.repository.listReadyByMemory({
      memoryId,
      viewerUserId: callerUserId,
      cursor: query.cursor,
      limit: query.limit,
    })
    const items = await this.presentItems(
      stored.items,
      access.role === 'owner',
      callerUserId,
      viewerAccountId,
    )
    return { items, nextCursor: stored.nextCursor }
  }

  async createUploadBatch(
    callerUserId: string,
    memoryId: string,
    files: readonly UploadFileDescriptor[],
  ): Promise<{ readonly items: readonly SignedMediaUploadItem[] }> {
    const access = await this.accessResolver.resolveMemory(callerUserId, memoryId)
    if (access === null) {
      throw new AppError('NOT_FOUND', { resource: 'memory' })
    }
    if (access.role !== 'owner' && access.role !== 'contribute') {
      throw new AppError('FORBIDDEN')
    }
    if (files.length > MEDIA_MAX_BATCH_FILES) {
      throw new AppError('TOO_MANY_FILES', { max: MEDIA_MAX_BATCH_FILES })
    }
    const prepared: {
      readonly id: string
      readonly kind: MediaKindValue
      readonly storageKey: string
      readonly sizeBytes: number
    }[] = []
    let totalBytes = 0
    for (let index = 0; index < files.length; index += 1) {
      const file = files[index]
      if (file === undefined) {
        continue
      }
      const extension = extensionForMedia(file.kind, file.contentType)
      if (extension === null) {
        throw new AppError('MEDIA_TYPE_NOT_ALLOWED', { index, contentType: file.contentType })
      }
      const maxBytes = MEDIA_MAX_BYTES_BY_KIND[file.kind]
      if (file.sizeBytes > maxBytes) {
        throw new AppError('FILE_TOO_LARGE', { index, maxBytes })
      }
      const mediaId = randomUUID()
      totalBytes += file.sizeBytes
      prepared.push({
        id: mediaId,
        kind: file.kind,
        storageKey: buildMemoryMediaPath(access.accountId, memoryId, mediaId, extension),
        sizeBytes: file.sizeBytes,
      })
    }
    await this.plan.assertWithin(access.accountId, 'storage_bytes', totalBytes)
    await this.repository.createPendingBatch({
      memoryId,
      uploadedByUserId: callerUserId,
      files: prepared,
    })
    try {
      const signedItems: SignedMediaUploadItem[] = []
      for (const entry of prepared) {
        const ticket = await this.memoriesStorage.createSignedUploadUrl(entry.storageKey)
        signedItems.push({
          mediaId: entry.id,
          path: ticket.path,
          uploadUrl: ticket.uploadUrl,
          token: ticket.token,
        })
      }
      return { items: signedItems }
    } catch (error: unknown) {
      await this.repository.deleteManyByIds(prepared.map((entry) => entry.id))
      throw error
    }
  }

  async completeUpload(
    callerUserId: string,
    mediaId: string,
    viewerAccountId?: string,
  ): Promise<MediaGalleryItem> {
    const existing = await this.repository.findById(mediaId, callerUserId)
    if (existing === null) {
      throw new AppError('NOT_FOUND', { resource: 'media' })
    }
    const access = await this.accessResolver.resolveMemory(callerUserId, existing.memoryId)
    if (access === null) {
      throw new AppError('NOT_FOUND', { resource: 'media' })
    }
    if (existing.uploadedBy.userId !== callerUserId) {
      throw new AppError('FORBIDDEN')
    }
    if (existing.status === 'ready') {
      const [presented] = await this.presentItems(
        [existing],
        access.role === 'owner',
        callerUserId,
        viewerAccountId,
      )
      if (presented === undefined) {
        throw new AppError('INTERNAL_ERROR')
      }
      return presented
    }
    const stat = await this.memoriesStorage.stat(existing.storageKey)
    if (stat === null) {
      throw new AppError('MEDIA_NOT_UPLOADED')
    }
    const maxBytes = MEDIA_MAX_BYTES_BY_KIND[existing.kind]
    if (stat.sizeBytes > maxBytes) {
      await this.repository.deleteById(mediaId)
      await this.memoriesStorage.delete(existing.storageKey)
      throw new AppError('FILE_TOO_LARGE', { index: 0, maxBytes })
    }
    let finalSizeBytes = existing.sizeBytes
    if (!isWithinSizeTolerance(existing.sizeBytes, stat.sizeBytes)) {
      finalSizeBytes = stat.sizeBytes
      const extraBytes = finalSizeBytes - existing.sizeBytes
      if (extraBytes > 0) {
        try {
          await this.plan.assertWithin(access.accountId, 'storage_bytes', extraBytes)
        } catch (error: unknown) {
          await this.repository.deleteById(mediaId)
          await this.memoriesStorage.delete(existing.storageKey)
          throw error
        }
      }
    }
    const completed = await this.repository.markReady(mediaId, finalSizeBytes, callerUserId)
    if (completed === null) {
      throw new AppError('NOT_FOUND', { resource: 'media' })
    }
    if (completed.transitioned) {
      await this.notifyOwners(access.accountId, callerUserId, completed.item)
    }
    const [presented] = await this.presentItems(
      [completed.item],
      access.role === 'owner',
      callerUserId,
      viewerAccountId,
    )
    if (presented === undefined) {
      throw new AppError('INTERNAL_ERROR')
    }
    return presented
  }

  async remove(callerUserId: string, mediaId: string): Promise<void> {
    const existing = await this.repository.findById(mediaId, callerUserId)
    if (existing === null) {
      throw new AppError('NOT_FOUND', { resource: 'media' })
    }
    const access = await this.accessResolver.resolveMemory(callerUserId, existing.memoryId)
    if (access === null) {
      throw new AppError('NOT_FOUND', { resource: 'media' })
    }
    const isOwner = access.role === 'owner'
    const isUploaderCancelingPending =
      existing.status === 'pending' && existing.uploadedBy.userId === callerUserId
    if (!isOwner && !isUploaderCancelingPending) {
      throw new AppError('FORBIDDEN')
    }
    const deletedKey = await this.repository.deleteById(mediaId)
    if (deletedKey !== null) {
      await this.memoriesStorage.delete(deletedKey)
    }
  }

  private async notifyOwners(
    accountId: string,
    actorUserId: string,
    media: StoredMediaGalleryItem,
  ): Promise<void> {
    try {
      const memberIds = await this.repository.listAccountMemberIds(accountId)
      await Promise.all(
        memberIds
          .filter((memberId) => memberId !== actorUserId)
          .map((memberId) =>
            this.notifications.publish({
              type: 'memory_media_added',
              userId: memberId,
              actorUserId,
              memoryId: media.memoryId,
              mediaKind: media.kind,
            }),
          ),
      )
    } catch (error: unknown) {
      logger.warn('Failed to notify memory owners about new media', {
        mediaId: media.id,
        error: serializeError(error),
      })
    }
  }

  private async presentItems(
    items: readonly StoredMediaGalleryItem[],
    canDelete: boolean,
    viewerUserId: string,
    viewerAccountId?: string,
  ): Promise<readonly MediaGalleryItem[]> {
    const otherUploaderIds = items
      .map((item) => item.uploadedBy.userId)
      .filter((id) => id !== viewerUserId)
    const overrides =
      viewerAccountId === undefined
        ? EMPTY_VIEWER_OVERRIDES
        : await this.identityResolver.findOverridesByAccount(viewerAccountId, otherUploaderIds)
    const resolvedUploaders = items.map((item) =>
      item.uploadedBy.userId === viewerUserId
        ? { displayName: item.uploadedBy.displayName, avatarPath: item.uploadedBy.avatarPath }
        : applyViewerOverride(item.uploadedBy, overrides.get(item.uploadedBy.userId)),
    )
    const mediaKeys = items.map((item) => item.storageKey)
    const avatarPaths = resolvedUploaders.flatMap((uploader) =>
      uploader.avatarPath === null ? [] : [uploader.avatarPath],
    )
    const [signedMedia, signedAvatars] = await Promise.all([
      this.memoriesStorage.createSignedReadUrls(mediaKeys, MEDIA_READ_URL_TTL_SECONDS),
      this.avatarsStorage.createSignedReadUrls(avatarPaths, AVATAR_READ_URL_TTL_SECONDS),
    ])
    return items.map((item, index) => {
      const uploader = resolvedUploaders[index] ?? {
        displayName: item.uploadedBy.displayName,
        avatarPath: item.uploadedBy.avatarPath,
      }
      return {
        id: item.id,
        kind: item.kind,
        url: signedMedia.get(item.storageKey) ?? null,
        uploadedBy: {
          userId: item.uploadedBy.userId,
          displayName: uploader.displayName,
          avatarUrl:
            uploader.avatarPath === null ? null : (signedAvatars.get(uploader.avatarPath) ?? null),
        },
        isCover: item.isCover,
        counts: item.counts,
        likedByMe: item.likedByMe,
        myReaction: item.myReaction,
        reactionCounts: item.reactionCounts,
        canDelete,
        createdAt: item.createdAt,
      }
    })
  }
}
