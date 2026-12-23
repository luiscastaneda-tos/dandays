import { describe, expect, it } from 'vitest'
import type { ResolvedAccess } from '../../shared/access/access-policy'
import type { AccessResolver } from '../../shared/access/access-resolver'
import { AppError } from '../../shared/errors/app-error'
import type {
  NotificationEvent,
  NotificationsPublisher,
} from '../../shared/notifications/notifications-publisher'
import type { ViewerIdentityResolver } from '../../shared/persons/viewer-identity-resolver'
import {
  createEmptyReactionCounts,
  type ReactionKindValue,
} from '../../shared/reactions/reaction-kinds'
import type { FileStorage, SignedUpload } from '../../shared/storage/file-storage'
import type { ReactionsRepository, ReadyMediaReactionTarget } from './reactions.repository'
import { listLikesQuerySchema, setReactionBodySchema } from './reactions.schemas'
import {
  ReactionsService,
  type ListLikesQuery,
  type SetLikeRepositoryResult,
  type StoredListLikesResult,
} from './reactions.service'

const USER_ID = '11111111-1111-4111-8111-111111111111'
const OTHER_USER_ID = '66666666-6666-4666-8666-666666666666'
const OWNER_ID = '55555555-5555-4555-8555-555555555555'
const MEMORY_ID = '22222222-2222-4222-8222-222222222222'
const MEDIA_ID = '33333333-3333-4333-8333-333333333333'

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
  allowed = true
  resolveFolder(): Promise<ResolvedAccess | null> {
    return Promise.resolve(null)
  }
  resolveMemory(): Promise<ResolvedAccess | null> {
    return Promise.resolve(
      this.allowed
        ? { role: 'comment', accountId: 'acc-1', highestAccessibleFolderId: null }
        : null,
    )
  }
  getFolderChainRootToLeaf(): Promise<readonly []> {
    return Promise.resolve([])
  }
  getInheritingSubtreeFolderIds(): Promise<readonly []> {
    return Promise.resolve([])
  }
}

interface StoredReactionRow {
  readonly id: string
  readonly memoryId: string
  readonly mediaId: string | null
  readonly userId: string
  kind: ReactionKindValue
  readonly createdAt: string
}

class FakeReactionsRepository implements ReactionsRepository {
  mediaTarget: ReadyMediaReactionTarget | null = {
    memoryId: MEMORY_ID,
    uploadedByUserId: OWNER_ID,
  }
  memberIds: readonly string[] = [OWNER_ID]
  reactions: StoredReactionRow[] = []
  lastListLikesQuery: ListLikesQuery | null = null
  private sequence = 1

  findReadyMediaTarget(): Promise<ReadyMediaReactionTarget | null> {
    return Promise.resolve(this.mediaTarget)
  }
  listAccountMemberIds(): Promise<readonly string[]> {
    return Promise.resolve(this.memberIds)
  }
  setMemoryReaction(
    memoryId: string,
    userId: string,
    kind: ReactionKindValue | null,
  ): Promise<SetLikeRepositoryResult> {
    return Promise.resolve(this.applyReaction(memoryId, null, userId, kind))
  }
  setMediaReaction(
    memoryId: string,
    mediaId: string,
    userId: string,
    kind: ReactionKindValue | null,
  ): Promise<SetLikeRepositoryResult> {
    return Promise.resolve(this.applyReaction(memoryId, mediaId, userId, kind))
  }
  listLikes(memoryId: string, query: ListLikesQuery): Promise<StoredListLikesResult> {
    this.lastListLikesQuery = query
    const mediaId = query.mediaId ?? null
    const matching = this.reactions.filter(
      (row) =>
        row.memoryId === memoryId &&
        row.mediaId === mediaId &&
        (query.kind === undefined || row.kind === query.kind),
    )
    const items =
      matching.length > 0
        ? matching.map((row) => ({
            id: row.id,
            userId: row.userId,
            displayName: row.userId === USER_ID ? 'Ana Ruiz' : 'Luis Perez',
            username: row.userId === USER_ID ? 'ana.ruiz' : 'luis.perez',
            avatarPath: row.userId === USER_ID ? 'users/ana/pic.png' : null,
            kind: row.kind,
            createdAt: row.createdAt,
          }))
        : [
            {
              id: '44444444-4444-4444-8444-444444444444',
              userId: USER_ID,
              displayName: 'Ana Ruiz',
              username: 'ana.ruiz',
              avatarPath: 'users/ana/pic.png',
              kind: 'like' as const,
              createdAt: '2026-12-15T10:00:00.000Z',
            },
          ]
    return Promise.resolve({
      items,
      nextCursor: null,
    })
  }

  private applyReaction(
    memoryId: string,
    mediaId: string | null,
    userId: string,
    kind: ReactionKindValue | null,
  ): SetLikeRepositoryResult {
    let created = false
    const index = this.reactions.findIndex(
      (row) => row.memoryId === memoryId && row.mediaId === mediaId && row.userId === userId,
    )
    if (kind !== null) {
      if (index === -1) {
        this.reactions.push({
          id: `44444444-4444-4444-8444-00000000000${String(this.sequence++)}`,
          memoryId,
          mediaId,
          userId,
          kind,
          createdAt: '2026-12-15T10:00:00.000Z',
        })
        created = true
      } else {
        const existing = this.reactions[index]
        if (existing !== undefined && existing.kind !== kind) {
          existing.kind = kind
        }
      }
    } else if (index !== -1) {
      this.reactions.splice(index, 1)
    }

    const reactionCounts = createEmptyReactionCounts()
    let likeCount = 0
    for (const row of this.reactions) {
      if (row.memoryId === memoryId && row.mediaId === mediaId) {
        reactionCounts[row.kind] += 1
        likeCount += 1
      }
    }

    return {
      likeCount,
      likedByMe: kind !== null,
      myReaction: kind,
      reactionCounts,
      created,
    }
  }
}

describe('ReactionsService', () => {
  it('sets, switches, and removes memory and media reactions and returns kind in listLikes', async () => {
    const repo = new FakeReactionsRepository()
    const service = new ReactionsService(repo, new FakeAccessResolver(), new FakeStorage())

    expect(await service.setMemoryReaction(USER_ID, MEMORY_ID, 'like')).toEqual({
      likeCount: 1,
      likedByMe: true,
      myReaction: 'like',
      reactionCounts: { like: 1, love: 0, haha: 0, sad: 0, wow: 0 },
    })

    expect(await service.setMemoryReaction(OTHER_USER_ID, MEMORY_ID, 'wow')).toEqual({
      likeCount: 2,
      likedByMe: true,
      myReaction: 'wow',
      reactionCounts: { like: 1, love: 0, haha: 0, sad: 0, wow: 1 },
    })

    expect(await service.setMemoryReaction(USER_ID, MEMORY_ID, 'love')).toEqual({
      likeCount: 2,
      likedByMe: true,
      myReaction: 'love',
      reactionCounts: { like: 0, love: 1, haha: 0, sad: 0, wow: 1 },
    })

    const likes = await service.listLikes(USER_ID, MEMORY_ID, { limit: 20 })
    expect(likes.items).toEqual([
      {
        userId: USER_ID,
        displayName: 'Ana Ruiz',
        username: 'ana.ruiz',
        avatarUrl: 'https://s.test/users/ana/pic.png',
        kind: 'love',
        createdAt: '2026-12-15T10:00:00.000Z',
      },
      {
        userId: OTHER_USER_ID,
        displayName: 'Luis Perez',
        username: 'luis.perez',
        avatarUrl: null,
        kind: 'wow',
        createdAt: '2026-12-15T10:00:00.000Z',
      },
    ])

    const wowLikes = await service.listLikes(USER_ID, MEMORY_ID, { kind: 'wow', limit: 20 })
    expect(repo.lastListLikesQuery).toEqual({ kind: 'wow', limit: 20 })
    expect(wowLikes.items).toEqual([
      {
        userId: OTHER_USER_ID,
        displayName: 'Luis Perez',
        username: 'luis.perez',
        avatarUrl: null,
        kind: 'wow',
        createdAt: '2026-12-15T10:00:00.000Z',
      },
    ])

    expect(await service.setMemoryReaction(USER_ID, MEMORY_ID, null)).toEqual({
      likeCount: 1,
      likedByMe: false,
      myReaction: null,
      reactionCounts: { like: 0, love: 0, haha: 0, sad: 0, wow: 1 },
    })

    expect(await service.setMediaReaction(USER_ID, MEDIA_ID, 'haha')).toEqual({
      likeCount: 1,
      likedByMe: true,
      myReaction: 'haha',
      reactionCounts: { like: 0, love: 0, haha: 1, sad: 0, wow: 0 },
    })

    expect(await service.setMediaReaction(USER_ID, MEDIA_ID, null)).toEqual({
      likeCount: 0,
      likedByMe: false,
      myReaction: null,
      reactionCounts: { like: 0, love: 0, haha: 0, sad: 0, wow: 0 },
    })
  })

  it('throws NOT_FOUND when viewer has no access to the memory', async () => {
    const access = new FakeAccessResolver()
    access.allowed = false
    const service = new ReactionsService(new FakeReactionsRepository(), access, new FakeStorage())

    const error: unknown = await service
      .setMemoryReaction(USER_ID, MEMORY_ID, 'like')
      .catch((reason: unknown) => reason)

    expect(error).toBeInstanceOf(AppError)
    expect((error as AppError).code).toBe('NOT_FOUND')
  })

  it('uses viewer custom person nickname and avatar in listLikes for other users', async () => {
    const viewerId = '99999999-9999-4999-8999-999999999999'
    const identityResolver: ViewerIdentityResolver = {
      findOverridesByAccount: () =>
        Promise.resolve(
          new Map([
            [
              USER_ID,
              { nickname: 'Ana de la prepa', fullName: null, avatarPath: 'persons/acc-v/ana.jpg' },
            ],
          ]),
        ),
      findOverridesByUser: () => Promise.resolve(new Map()),
    }
    const service = new ReactionsService(
      new FakeReactionsRepository(),
      new FakeAccessResolver(),
      new FakeStorage(),
      identityResolver,
    )

    const likes = await service.listLikes(viewerId, MEMORY_ID, { limit: 20 }, 'acc-v')
    expect(likes.items[0]?.displayName).toBe('Ana de la prepa')
    expect(likes.items[0]?.avatarUrl).toBe('https://s.test/persons/acc-v/ana.jpg')
    expect(likes.items[0]?.kind).toBe('like')
  })

  it('notifies owner only on newly created reactions and skips switches, idempotent repeats, removals, and self', async () => {
    const repo = new FakeReactionsRepository()
    const events: NotificationEvent[] = []
    const publisher: NotificationsPublisher = {
      publish: (event) => {
        events.push(event)
        return Promise.resolve()
      },
    }
    const service = new ReactionsService(
      repo,
      new FakeAccessResolver(),
      new FakeStorage(),
      undefined,
      publisher,
    )

    await service.setMemoryReaction(USER_ID, MEMORY_ID, 'like')
    expect(events).toEqual([
      {
        type: 'memory_liked',
        userId: OWNER_ID,
        actorUserId: USER_ID,
        memoryId: MEMORY_ID,
        mediaId: null,
        reactionKind: 'like',
      },
    ])

    events.length = 0
    await service.setMemoryReaction(USER_ID, MEMORY_ID, 'like')
    expect(events).toEqual([])

    await service.setMemoryReaction(USER_ID, MEMORY_ID, 'love')
    expect(events).toEqual([])

    await service.setMemoryReaction(USER_ID, MEMORY_ID, null)
    expect(events).toEqual([])

    await service.setMediaReaction(OWNER_ID, MEDIA_ID, 'sad')
    expect(events).toEqual([])

    await service.setMediaReaction(USER_ID, MEDIA_ID, 'wow')
    expect(events).toEqual([
      {
        type: 'memory_liked',
        userId: OWNER_ID,
        actorUserId: USER_ID,
        memoryId: MEMORY_ID,
        mediaId: MEDIA_ID,
        reactionKind: 'wow',
      },
    ])
  })

  it('accepts empty body, empty object, or reaction kind in setReactionBodySchema', () => {
    expect(setReactionBodySchema.parse(undefined)).toBeUndefined()
    expect(setReactionBodySchema.parse({})).toEqual({ kind: 'like' })
    expect(setReactionBodySchema.parse({ kind: 'love' })).toEqual({ kind: 'love' })
    expect(setReactionBodySchema.safeParse({ kind: 'angry' }).success).toBe(false)
  })

  it('accepts optional kind filter in listLikesQuerySchema', () => {
    expect(listLikesQuerySchema.parse({})).toEqual({ limit: 20 })
    expect(listLikesQuerySchema.parse({ kind: 'love', limit: '10' })).toEqual({
      kind: 'love',
      limit: 10,
    })
    expect(listLikesQuerySchema.safeParse({ kind: 'angry' }).success).toBe(false)
  })
})
