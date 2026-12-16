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
import type { ReactionsRepository, ReadyMediaReactionTarget } from './reactions.repository'
import {
  ReactionsService,
  type SetLikeRepositoryResult,
  type StoredListLikesResult,
} from './reactions.service'

const USER_ID = '11111111-1111-4111-8111-111111111111'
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

class FakeReactionsRepository implements ReactionsRepository {
  mediaTarget: ReadyMediaReactionTarget | null = {
    memoryId: MEMORY_ID,
    uploadedByUserId: OWNER_ID,
  }
  memberIds: readonly string[] = [OWNER_ID]
  nextCreated = true

  findReadyMediaTarget(): Promise<ReadyMediaReactionTarget | null> {
    return Promise.resolve(this.mediaTarget)
  }
  listAccountMemberIds(): Promise<readonly string[]> {
    return Promise.resolve(this.memberIds)
  }
  setMemoryLike(
    _memoryId: string,
    _userId: string,
    liked: boolean,
  ): Promise<SetLikeRepositoryResult> {
    return Promise.resolve({
      likeCount: liked ? 1 : 0,
      likedByMe: liked,
      created: liked && this.nextCreated,
    })
  }
  setMediaLike(
    _memoryId: string,
    _mediaId: string,
    _userId: string,
    liked: boolean,
  ): Promise<SetLikeRepositoryResult> {
    return Promise.resolve({
      likeCount: liked ? 1 : 0,
      likedByMe: liked,
      created: liked && this.nextCreated,
    })
  }
  listLikes(): Promise<StoredListLikesResult> {
    return Promise.resolve({
      items: [
        {
          id: '44444444-4444-4444-8444-444444444444',
          userId: USER_ID,
          displayName: 'Ana Ruiz',
          username: 'ana.ruiz',
          avatarPath: 'users/ana/pic.png',
          createdAt: '2026-12-15T10:00:00.000Z',
        },
      ],
      nextCursor: null,
    })
  }
}

describe('ReactionsService', () => {
  it('toggles memory and media likes and signs avatars in listLikes', async () => {
    const service = new ReactionsService(
      new FakeReactionsRepository(),
      new FakeAccessResolver(),
      new FakeStorage(),
    )

    expect(await service.setMemoryLike(USER_ID, MEMORY_ID, true)).toEqual({
      likeCount: 1,
      likedByMe: true,
    })
    expect(await service.setMediaLike(USER_ID, MEDIA_ID, false)).toEqual({
      likeCount: 0,
      likedByMe: false,
    })
    const likes = await service.listLikes(USER_ID, MEMORY_ID, { limit: 20 })
    expect(likes.items[0]?.avatarUrl).toBe('https://s.test/users/ana/pic.png')
  })

  it('throws NOT_FOUND when viewer has no access to the memory', async () => {
    const access = new FakeAccessResolver()
    access.allowed = false
    const service = new ReactionsService(new FakeReactionsRepository(), access, new FakeStorage())

    const error: unknown = await service
      .setMemoryLike(USER_ID, MEMORY_ID, true)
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
            [USER_ID, { nickname: 'Ana de la prepa', avatarPath: 'persons/acc-v/ana.jpg' }],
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
  })

  it('notifies owner only on newly created likes and skips self or idempotent repeats', async () => {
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

    await service.setMemoryLike(USER_ID, MEMORY_ID, true)
    expect(events).toEqual([
      {
        type: 'memory_liked',
        userId: OWNER_ID,
        actorUserId: USER_ID,
        memoryId: MEMORY_ID,
        mediaId: null,
      },
    ])

    events.length = 0
    repo.nextCreated = false
    await service.setMemoryLike(USER_ID, MEMORY_ID, true)
    expect(events).toEqual([])

    repo.nextCreated = true
    await service.setMediaLike(OWNER_ID, MEDIA_ID, true)
    expect(events).toEqual([])

    await service.setMediaLike(USER_ID, MEDIA_ID, true)
    expect(events).toEqual([
      {
        type: 'memory_liked',
        userId: OWNER_ID,
        actorUserId: USER_ID,
        memoryId: MEMORY_ID,
        mediaId: MEDIA_ID,
      },
    ])
  })
})
