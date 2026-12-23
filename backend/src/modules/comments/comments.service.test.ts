import { describe, expect, it } from 'vitest'
import type { ResolvedAccess } from '../../shared/access/access-policy'
import type { AccessResolver } from '../../shared/access/access-resolver'
import { AppError } from '../../shared/errors/app-error'
import type {
  NotificationEvent,
  NotificationsPublisher,
} from '../../shared/notifications/notifications-publisher'
import type { ViewerIdentityResolver } from '../../shared/persons/viewer-identity-resolver'
import type { FileStorage, SignedUpload } from '../../shared/storage/file-storage'
import type { CommentsRepository, ReadyMediaCommentTarget } from './comments.repository'
import {
  CommentsService,
  type CommentDeleteInfo,
  type StoredCommentItem,
  type StoredListCommentsResult,
} from './comments.service'

const OWNER_ID = '11111111-1111-4111-8111-111111111111'
const GUEST_ID = '22222222-2222-4222-8222-222222222222'
const OTHER_GUEST_ID = '33333333-3333-4333-8333-333333333333'
const MEMORY_ID = '44444444-4444-4444-8444-444444444444'
const COMMENT_ID = '55555555-5555-4555-8555-555555555555'

class FakeStorage implements FileStorage {
  createSignedUploadUrl(path: string): Promise<SignedUpload> {
    return Promise.resolve({ path, uploadUrl: `https://s.test/${path}`, token: 't' })
  }
  createSignedReadUrl(path: string): Promise<string | null> {
    return Promise.resolve(`https://s.test/${path}`)
  }
  createSignedReadUrls(paths: readonly string[]): Promise<ReadonlyMap<string, string>> {
    return Promise.resolve(new Map(paths.map((p) => [p, `https://s.test/${p}`])))
  }
  stat(): Promise<null> {
    return Promise.resolve(null)
  }
  delete(): Promise<void> {
    return Promise.resolve()
  }
}

class FakeAccessResolver implements AccessResolver {
  roles = new Map<string, ResolvedAccess>()
  resolveFolder(): Promise<ResolvedAccess | null> {
    return Promise.resolve(null)
  }
  resolveMemory(userId: string): Promise<ResolvedAccess | null> {
    return Promise.resolve(this.roles.get(userId) ?? null)
  }
  getFolderChainRootToLeaf(): Promise<readonly []> {
    return Promise.resolve([])
  }
  getInheritingSubtreeFolderIds(): Promise<readonly []> {
    return Promise.resolve([])
  }
}

class FakeCommentsRepository implements CommentsRepository {
  mediaTarget: ReadyMediaCommentTarget | null = { uploadedByUserId: OWNER_ID }
  memberIds: readonly string[] = [OWNER_ID]
  deleteInfo: CommentDeleteInfo | null = {
    id: COMMENT_ID,
    memoryId: MEMORY_ID,
    authorUserId: GUEST_ID,
  }
  removedIds: string[] = []
  listResult: StoredListCommentsResult = { items: [], nextCursor: null }

  listByMemory(): Promise<StoredListCommentsResult> {
    return Promise.resolve(this.listResult)
  }
  findReadyMediaInMemory(): Promise<ReadyMediaCommentTarget | null> {
    return Promise.resolve(this.mediaTarget)
  }
  listAccountMemberIds(): Promise<readonly string[]> {
    return Promise.resolve(this.memberIds)
  }
  create(input: {
    readonly memoryId: string
    readonly mediaId: string | null
    readonly authorUserId: string
    readonly body: string
  }): Promise<StoredCommentItem> {
    return Promise.resolve({
      id: COMMENT_ID,
      body: input.body,
      author: { userId: input.authorUserId, displayName: 'Ana Ruiz', avatarPath: null },
      media: null,
      createdAt: '2026-12-15T10:00:00.000Z',
    })
  }
  findForDelete(): Promise<CommentDeleteInfo | null> {
    return Promise.resolve(this.deleteInfo)
  }
  remove(commentId: string): Promise<void> {
    this.removedIds.push(commentId)
    return Promise.resolve()
  }
}

describe('CommentsService', () => {
  it('allows both comment author and memory owner to delete, but rejects another guest with FORBIDDEN', async () => {
    const repo = new FakeCommentsRepository()
    const access = new FakeAccessResolver()
    access.roles.set(OWNER_ID, {
      role: 'owner',
      accountId: 'acc-1',
      highestAccessibleFolderId: null,
    })
    access.roles.set(GUEST_ID, {
      role: 'comment',
      accountId: 'acc-1',
      highestAccessibleFolderId: null,
    })
    access.roles.set(OTHER_GUEST_ID, {
      role: 'comment',
      accountId: 'acc-1',
      highestAccessibleFolderId: null,
    })
    const service = new CommentsService(repo, access, new FakeStorage(), new FakeStorage())

    const forbidden: unknown = await service
      .remove(OTHER_GUEST_ID, COMMENT_ID)
      .catch((error: unknown) => error)
    expect(forbidden).toBeInstanceOf(AppError)
    expect((forbidden as AppError).code).toBe('FORBIDDEN')

    await service.remove(GUEST_ID, COMMENT_ID)
    await service.remove(OWNER_ID, COMMENT_ID)
    expect(repo.removedIds).toEqual([COMMENT_ID, COMMENT_ID])
  })

  it('rejects commenting on a media item that is not ready or not in the memory', async () => {
    const repo = new FakeCommentsRepository()
    repo.mediaTarget = null
    const access = new FakeAccessResolver()
    access.roles.set(OWNER_ID, {
      role: 'owner',
      accountId: 'acc-1',
      highestAccessibleFolderId: null,
    })
    const service = new CommentsService(repo, access, new FakeStorage(), new FakeStorage())

    const error: unknown = await service
      .create(OWNER_ID, MEMORY_ID, {
        body: 'Qué bonita foto',
        mediaId: '66666666-6666-4666-8666-666666666666',
      })
      .catch((reason: unknown) => reason)

    expect(error).toBeInstanceOf(AppError)
    expect((error as AppError).code).toBe('NOT_FOUND')
  })

  it('applies the viewer custom nickname and avatar for other authors while keeping public profile when unmapped', async () => {
    const repo = new FakeCommentsRepository()
    repo.listResult = {
      items: [
        {
          id: COMMENT_ID,
          body: 'Hola',
          author: {
            userId: GUEST_ID,
            displayName: 'Ana Ruiz',
            avatarPath: 'users/ana/public.webp',
          },
          media: null,
          createdAt: '2026-12-15T10:00:00.000Z',
        },
      ],
      nextCursor: null,
    }
    const access = new FakeAccessResolver()
    access.roles.set(OWNER_ID, {
      role: 'owner',
      accountId: 'acc-owner',
      highestAccessibleFolderId: null,
    })
    const identityResolver: ViewerIdentityResolver = {
      findOverridesByAccount: (accountId) =>
        Promise.resolve(
          accountId === 'acc-owner'
            ? new Map([
                [
                  GUEST_ID,
                  { nickname: 'Anita', fullName: null, avatarPath: 'persons/acc-owner/anita.png' },
                ],
              ])
            : new Map(),
        ),
      findOverridesByUser: () => Promise.resolve(new Map()),
    }
    const service = new CommentsService(
      repo,
      access,
      new FakeStorage(),
      new FakeStorage(),
      identityResolver,
    )

    const result = await service.list(OWNER_ID, MEMORY_ID, { limit: 20 }, 'acc-owner')
    expect(result.items[0]?.author).toEqual({
      userId: GUEST_ID,
      displayName: 'Anita',
      avatarUrl: 'https://s.test/persons/acc-owner/anita.png',
    })
  })

  it('notifies memory owner and media uploader when a guest comments, excluding self', async () => {
    const repo = new FakeCommentsRepository()
    repo.mediaTarget = { uploadedByUserId: OTHER_GUEST_ID }
    const access = new FakeAccessResolver()
    access.roles.set(GUEST_ID, {
      role: 'comment',
      accountId: 'acc-1',
      highestAccessibleFolderId: null,
    })
    access.roles.set(OTHER_GUEST_ID, {
      role: 'contribute',
      accountId: 'acc-1',
      highestAccessibleFolderId: null,
    })
    access.roles.set(OWNER_ID, {
      role: 'owner',
      accountId: 'acc-1',
      highestAccessibleFolderId: null,
    })
    const events: NotificationEvent[] = []
    const publisher: NotificationsPublisher = {
      publish: (event) => {
        events.push(event)
        return Promise.resolve()
      },
    }
    const mediaId = '66666666-6666-4666-8666-666666666666'
    const service = new CommentsService(
      repo,
      access,
      new FakeStorage(),
      new FakeStorage(),
      undefined,
      publisher,
    )

    await service.create(GUEST_ID, MEMORY_ID, { body: 'Gran foto', mediaId })
    expect(events).toEqual([
      {
        type: 'memory_commented',
        userId: OWNER_ID,
        actorUserId: GUEST_ID,
        memoryId: MEMORY_ID,
        commentId: COMMENT_ID,
        mediaId,
      },
      {
        type: 'memory_commented',
        userId: OTHER_GUEST_ID,
        actorUserId: GUEST_ID,
        memoryId: MEMORY_ID,
        commentId: COMMENT_ID,
        mediaId,
      },
    ])

    events.length = 0
    await service.create(OWNER_ID, MEMORY_ID, { body: 'Nota mía' })
    expect(events).toEqual([])
  })
})
