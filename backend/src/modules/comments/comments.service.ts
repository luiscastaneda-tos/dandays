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
import { MEDIA_READ_URL_TTL_SECONDS } from '../../shared/storage/media-rules'
import type { CommentsRepository } from './comments.repository'

export const COMMENT_BODY_MAX_LENGTH = 2000
export const COMMENTS_DEFAULT_LIMIT = 20
export const COMMENTS_MAX_LIMIT = 50

export interface ListCommentsQuery {
  readonly mediaId?: string | undefined
  readonly cursor?: string | undefined
  readonly limit: number
}

export interface StoredCommentItem {
  readonly id: string
  readonly body: string
  readonly author: {
    readonly userId: string
    readonly displayName: string
    readonly avatarPath: string | null
  }
  readonly media: {
    readonly id: string
    readonly storageKey: string
    readonly kind: 'photo' | 'audio' | 'video'
  } | null
  readonly createdAt: string
}

export interface CommentItem {
  readonly id: string
  readonly body: string
  readonly author: {
    readonly userId: string
    readonly displayName: string
    readonly avatarUrl: string | null
  }
  readonly media: {
    readonly id: string
    readonly thumbUrl: string | null
    readonly kind: 'photo' | 'audio' | 'video'
  } | null
  readonly canDelete: boolean
  readonly createdAt: string
}

export interface StoredListCommentsResult {
  readonly items: readonly StoredCommentItem[]
  readonly nextCursor: string | null
}

export interface ListCommentsResult {
  readonly items: readonly CommentItem[]
  readonly nextCursor: string | null
}

export interface CreateCommentInput {
  readonly body: string
  readonly mediaId?: string | null | undefined
}

export interface CommentDeleteInfo {
  readonly id: string
  readonly memoryId: string
  readonly authorUserId: string
}

export class CommentsService {
  constructor(
    private readonly repository: CommentsRepository,
    private readonly accessResolver: AccessResolver,
    private readonly avatars: FileStorage,
    private readonly memoriesStorage: FileStorage,
    private readonly identityResolver: ViewerIdentityResolver = EMPTY_VIEWER_IDENTITY_RESOLVER,
  ) {}

  async list(
    userId: string,
    memoryId: string,
    query: ListCommentsQuery,
    viewerAccountId?: string,
  ): Promise<ListCommentsResult> {
    const access = await this.accessResolver.resolveMemory(userId, memoryId)
    if (access === null) {
      throw new AppError('NOT_FOUND', { resource: 'memory' })
    }
    const result = await this.repository.listByMemory(memoryId, query)
    const items = await this.hydrateItems(
      result.items,
      userId,
      access.role === 'owner',
      viewerAccountId,
    )
    return { items, nextCursor: result.nextCursor }
  }

  async create(
    userId: string,
    memoryId: string,
    input: CreateCommentInput,
    viewerAccountId?: string,
  ): Promise<CommentItem> {
    const access = await this.accessResolver.resolveMemory(userId, memoryId)
    if (access === null) {
      throw new AppError('NOT_FOUND', { resource: 'memory' })
    }
    const mediaId = input.mediaId ?? null
    if (mediaId !== null) {
      const exists = await this.repository.findReadyMediaInMemory(memoryId, mediaId)
      if (!exists) {
        throw new AppError('NOT_FOUND', { resource: 'media' })
      }
    }
    const created = await this.repository.create({
      memoryId,
      mediaId,
      authorUserId: userId,
      body: input.body,
    })
    const [hydrated] = await this.hydrateItems(
      [created],
      userId,
      access.role === 'owner',
      viewerAccountId,
    )
    if (hydrated === undefined) {
      throw new AppError('NOT_FOUND', { resource: 'comment' })
    }
    return hydrated
  }

  async remove(userId: string, commentId: string): Promise<void> {
    const comment = await this.repository.findForDelete(commentId)
    if (comment === null) {
      throw new AppError('NOT_FOUND', { resource: 'comment' })
    }
    const access = await this.accessResolver.resolveMemory(userId, comment.memoryId)
    if (access === null) {
      throw new AppError('NOT_FOUND', { resource: 'comment' })
    }
    if (comment.authorUserId !== userId && access.role !== 'owner') {
      throw new AppError('FORBIDDEN')
    }
    await this.repository.remove(commentId)
  }

  private async hydrateItems(
    items: readonly StoredCommentItem[],
    viewerUserId: string,
    viewerIsOwner: boolean,
    viewerAccountId?: string,
  ): Promise<readonly CommentItem[]> {
    const otherAuthorIds = items
      .map((item) => item.author.userId)
      .filter((id) => id !== viewerUserId)
    const overrides =
      viewerAccountId === undefined
        ? EMPTY_VIEWER_OVERRIDES
        : await this.identityResolver.findOverridesByAccount(viewerAccountId, otherAuthorIds)
    const resolvedAuthors = items.map((item) =>
      item.author.userId === viewerUserId
        ? { displayName: item.author.displayName, avatarPath: item.author.avatarPath }
        : applyViewerOverride(item.author, overrides.get(item.author.userId)),
    )
    const avatarPaths = resolvedAuthors
      .map((author) => author.avatarPath)
      .filter((path): path is string => path !== null)
    const mediaPaths = items
      .map((item) => (item.media?.kind === 'photo' ? item.media.storageKey : null))
      .filter((path): path is string => path !== null)

    const [avatarUrls, mediaUrls] = await Promise.all([
      this.avatars.createSignedReadUrls(avatarPaths, AVATAR_READ_URL_TTL_SECONDS),
      this.memoriesStorage.createSignedReadUrls(mediaPaths, MEDIA_READ_URL_TTL_SECONDS),
    ])

    return items.map((item, index) => {
      const author = resolvedAuthors[index] ?? {
        displayName: item.author.displayName,
        avatarPath: item.author.avatarPath,
      }
      return {
        id: item.id,
        body: item.body,
        author: {
          userId: item.author.userId,
          displayName: author.displayName,
          avatarUrl:
            author.avatarPath === null ? null : (avatarUrls.get(author.avatarPath) ?? null),
        },
        media:
          item.media === null
            ? null
            : {
                id: item.media.id,
                kind: item.media.kind,
                thumbUrl:
                  item.media.kind === 'photo'
                    ? (mediaUrls.get(item.media.storageKey) ?? null)
                    : null,
              },
        canDelete: viewerIsOwner || item.author.userId === viewerUserId,
        createdAt: item.createdAt,
      }
    })
  }
}
