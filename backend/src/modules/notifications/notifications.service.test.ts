import { describe, expect, it } from 'vitest'
import type { PrismaClient } from '../../generated/prisma/client'
import type { ResolvedAccess } from '../../shared/access/access-policy'
import type { AccessResolver } from '../../shared/access/access-resolver'
import { AppError } from '../../shared/errors/app-error'
import type { NotificationEvent } from '../../shared/notifications/notifications-publisher'
import type { FileStorage, SignedUpload } from '../../shared/storage/file-storage'
import {
  buildNotificationPayload,
  memoryLikedPayloadSchema,
  mergeLikeToPayload,
} from './notification-payload'
import type { NotificationsRepository } from './notifications.repository'
import {
  MEMORY_LIKE_DEDUPE_WINDOW_MS,
  MEMORY_MEDIA_GROUP_WINDOW_MS,
  NotificationsService,
  type ListNotificationsQuery,
  type MemoryLikedEvent,
  type MemoryMediaAddedEvent,
  type StoredListNotificationsResult,
} from './notifications.service'
import { PrismaNotificationsRepository } from './repositories/prisma-notifications.repository'

const USER_ID = '11111111-1111-4111-8111-111111111111'
const ACTOR_ID = '22222222-2222-4222-8222-222222222222'
const NOTIF_ID = '33333333-3333-4333-8333-333333333333'
const REQUEST_ID = '44444444-4444-4444-8444-444444444444'
const FOLDER_ID = '55555555-5555-4555-8555-555555555555'
const MEMORY_ID = '66666666-6666-4666-8666-666666666666'

class FakeStorage implements FileStorage {
  createSignedUploadUrl(path: string): Promise<SignedUpload> {
    return Promise.resolve({ path, uploadUrl: `https://storage.test/${path}`, token: 't' })
  }

  createSignedReadUrl(path: string): Promise<string | null> {
    return Promise.resolve(`https://storage.test/${path}`)
  }

  createSignedReadUrls(paths: readonly string[]): Promise<ReadonlyMap<string, string>> {
    return Promise.resolve(new Map(paths.map((p) => [p, `https://storage.test/${p}`])))
  }

  stat(): Promise<null> {
    return Promise.resolve(null)
  }

  delete(): Promise<void> {
    return Promise.resolve()
  }
}

class FakeAccessResolver implements AccessResolver {
  folderAccess = new Map<string, ResolvedAccess>()
  memoryAccess = new Map<string, ResolvedAccess>()

  resolveFolder(_userId: string, folderId: string): Promise<ResolvedAccess | null> {
    return Promise.resolve(this.folderAccess.get(folderId) ?? null)
  }

  resolveMemory(_userId: string, memoryId: string): Promise<ResolvedAccess | null> {
    return Promise.resolve(this.memoryAccess.get(memoryId) ?? null)
  }

  getFolderChainRootToLeaf(): Promise<readonly []> {
    return Promise.resolve([])
  }

  getInheritingSubtreeFolderIds(): Promise<readonly []> {
    return Promise.resolve([])
  }
}

class FakeNotificationsRepository implements NotificationsRepository {
  readonly published: NotificationEvent[] = []
  listResult: StoredListNotificationsResult = {
    recipientDisplayName: 'Ana Ruiz',
    items: [],
    nextCursor: null,
    counts: { unread: 0, pendingRequests: 0, sent: 0 },
  }
  unread = 2
  markReadResult = true
  allReadCalled = false

  listByUser(
    _userId: string,
    _query: ListNotificationsQuery,
  ): Promise<StoredListNotificationsResult> {
    return Promise.resolve(this.listResult)
  }

  countUnread(): Promise<number> {
    return Promise.resolve(this.unread)
  }

  markRead(): Promise<boolean> {
    return Promise.resolve(this.markReadResult)
  }

  markAllRead(): Promise<void> {
    this.allReadCalled = true
    return Promise.resolve()
  }

  create(event: NotificationEvent): Promise<void> {
    this.published.push(event)
    return Promise.resolve()
  }

  readonly grouped: { event: MemoryMediaAddedEvent; openSince: Date }[] = []
  readonly likedDeduplicated: { event: MemoryLikedEvent; since: Date }[] = []

  addToMediaGroup(event: MemoryMediaAddedEvent, openSince: Date): Promise<void> {
    this.grouped.push({ event, openSince })
    return Promise.resolve()
  }

  createMemoryLikeIfNotRecent(event: MemoryLikedEvent, since: Date): Promise<void> {
    this.likedDeduplicated.push({ event, since })
    return Promise.resolve()
  }
}

describe('NotificationsService', () => {
  it('signs actor avatars and computes theirLabel omitting identical recipient display name', async () => {
    const repo = new FakeNotificationsRepository()
    repo.listResult = {
      recipientDisplayName: 'Ana Ruiz',
      items: [
        {
          id: NOTIF_ID,
          type: 'invitation_received',
          createdAt: '2026-12-14T10:00:00.000Z',
          readAt: null,
          actor: {
            userId: ACTOR_ID,
            displayName: 'Diego Martínez',
            username: 'diegomtz',
            avatarPath: 'users/actor/pic.png',
          },
          target: {
            kind: 'link_request',
            linkRequestId: REQUEST_ID,
            status: 'pending',
            personRelationship: null,
            personNickname: 'Ana Ruiz',
          },
        },
        {
          id: '77777777-7777-4777-8777-777777777777',
          type: 'invitation_received',
          createdAt: '2026-12-14T09:00:00.000Z',
          readAt: null,
          actor: null,
          target: {
            kind: 'link_request',
            linkRequestId: REQUEST_ID,
            status: 'pending',
            personRelationship: 'Hermana',
            personNickname: 'Anita',
          },
        },
      ],
      nextCursor: null,
      counts: { unread: 2, pendingRequests: 1, sent: 3 },
    }
    const service = new NotificationsService(repo, new FakeStorage(), new FakeAccessResolver())

    const result = await service.list(USER_ID, { filter: 'all', limit: 20 })

    expect(result.counts).toEqual({ unread: 2, pendingRequests: 1, sent: 3 })

    expect(result.items[0]?.actor?.avatarUrl).toBe('https://storage.test/users/actor/pic.png')
    expect(result.items[0]?.target).toEqual({
      kind: 'link_request',
      linkRequestId: REQUEST_ID,
      status: 'pending',
      theirLabel: null,
    })
    expect(result.items[1]?.actor).toBeNull()
    expect(result.items[1]?.target).toEqual({
      kind: 'link_request',
      linkRequestId: REQUEST_ID,
      status: 'pending',
      theirLabel: 'Hermana',
    })
  })

  it('degrades shared folder and memory notifications to unavailable when access is revoked', async () => {
    const repo = new FakeNotificationsRepository()
    const access = new FakeAccessResolver()
    access.folderAccess.set(FOLDER_ID, {
      role: 'comment',
      accountId: 'acc-1',
      highestAccessibleFolderId: FOLDER_ID,
    })
    repo.listResult = {
      recipientDisplayName: 'Ana Ruiz',
      items: [
        {
          id: NOTIF_ID,
          type: 'folder_shared',
          createdAt: '2026-12-14T10:00:00.000Z',
          readAt: null,
          actor: null,
          target: { kind: 'folder', folderId: FOLDER_ID, folderName: 'Familia' },
        },
        {
          id: '88888888-8888-4888-8888-888888888888',
          type: 'memory_shared',
          createdAt: '2026-12-14T09:00:00.000Z',
          readAt: null,
          actor: null,
          target: { kind: 'memory', memoryId: MEMORY_ID, memoryTitle: 'Secreto' },
        },
      ],
      nextCursor: null,
      counts: { unread: 2, pendingRequests: 0, sent: 0 },
    }
    const service = new NotificationsService(repo, new FakeStorage(), access)

    const result = await service.list(USER_ID, { filter: 'all', limit: 20 })

    expect(result.items[0]?.target).toEqual({
      kind: 'folder',
      folderId: FOLDER_ID,
      folderName: 'Familia',
    })
    expect(result.items[1]?.target).toEqual({ kind: 'unavailable' })
  })

  it('returns media counts for memory_media_added while the recipient still has access', async () => {
    const repo = new FakeNotificationsRepository()
    const access = new FakeAccessResolver()
    access.memoryAccess.set(MEMORY_ID, {
      role: 'owner',
      accountId: 'acc-1',
      highestAccessibleFolderId: null,
    })
    const mediaTarget = {
      kind: 'memory_media',
      memoryId: MEMORY_ID,
      memoryTitle: 'Viaje a Oaxaca',
      photos: 3,
      videos: 1,
      audios: 0,
    } as const
    repo.listResult = {
      recipientDisplayName: 'Ana Ruiz',
      items: [
        {
          id: NOTIF_ID,
          type: 'memory_media_added',
          createdAt: '2026-12-14T10:00:00.000Z',
          readAt: null,
          actor: null,
          target: mediaTarget,
        },
      ],
      nextCursor: null,
      counts: { unread: 1, pendingRequests: 0, sent: 0 },
    }
    const service = new NotificationsService(repo, new FakeStorage(), access)

    const granted = await service.list(USER_ID, { filter: 'all', limit: 20 })
    access.memoryAccess.clear()
    const revoked = await service.list(USER_ID, { filter: 'all', limit: 20 })

    expect(granted.items[0]?.target).toEqual(mediaTarget)
    expect(revoked.items[0]?.target).toEqual({ kind: 'unavailable' })
  })

  it('throws NOT_FOUND when marking a missing notification as read', async () => {
    const repo = new FakeNotificationsRepository()
    repo.markReadResult = false
    const service = new NotificationsService(repo, new FakeStorage(), new FakeAccessResolver())

    const error: unknown = await service
      .markRead(USER_ID, NOTIF_ID)
      .catch((reason: unknown) => reason)

    expect(error).toBeInstanceOf(AppError)
    expect((error as AppError).code).toBe('NOT_FOUND')
  })

  it('publishes events through the repository', async () => {
    const repo = new FakeNotificationsRepository()
    const service = new NotificationsService(repo, new FakeStorage(), new FakeAccessResolver())

    await service.publish({
      type: 'folder_shared',
      userId: USER_ID,
      actorUserId: ACTOR_ID,
      folderId: FOLDER_ID,
    })

    expect(repo.published).toHaveLength(1)
  })

  it('groups memory_media_added events inside the open window instead of creating one each', async () => {
    const repo = new FakeNotificationsRepository()
    const service = new NotificationsService(repo, new FakeStorage(), new FakeAccessResolver())
    const before = Date.now()

    await service.publish({
      type: 'memory_media_added',
      userId: USER_ID,
      actorUserId: ACTOR_ID,
      memoryId: MEMORY_ID,
      mediaKind: 'photo',
    })

    expect(repo.published).toHaveLength(0)
    expect(repo.grouped).toHaveLength(1)
    const openSince = repo.grouped[0]?.openSince.getTime() ?? 0
    expect(before - openSince).toBeGreaterThanOrEqual(MEMORY_MEDIA_GROUP_WINDOW_MS - 1000)
    expect(before - openSince).toBeLessThanOrEqual(MEMORY_MEDIA_GROUP_WINDOW_MS + 1000)
  })

  it('deduplicates memory_liked events inside the dedupe window and degrades unavailable activity targets', async () => {
    const repo = new FakeNotificationsRepository()
    const access = new FakeAccessResolver()
    access.memoryAccess.set(MEMORY_ID, {
      role: 'owner',
      accountId: 'acc-1',
      highestAccessibleFolderId: null,
    })
    const mediaId = '99999999-9999-4999-8999-999999999999'
    const service = new NotificationsService(repo, new FakeStorage(), access)
    const before = Date.now()

    await service.publish({
      type: 'memory_liked',
      userId: USER_ID,
      actorUserId: ACTOR_ID,
      memoryId: MEMORY_ID,
      mediaId,
    })

    expect(repo.published).toHaveLength(0)
    expect(repo.likedDeduplicated).toHaveLength(1)
    const since = repo.likedDeduplicated[0]?.since.getTime() ?? 0
    expect(before - since).toBeGreaterThanOrEqual(MEMORY_LIKE_DEDUPE_WINDOW_MS - 1000)
    expect(before - since).toBeLessThanOrEqual(MEMORY_LIKE_DEDUPE_WINDOW_MS + 1000)

    repo.listResult = {
      recipientDisplayName: 'Ana Ruiz',
      items: [
        {
          id: NOTIF_ID,
          type: 'memory_commented',
          createdAt: '2026-12-16T10:00:00.000Z',
          readAt: null,
          actor: null,
          target: {
            kind: 'memory_activity',
            memoryId: MEMORY_ID,
            memoryTitle: 'Viaje a Oaxaca',
            mediaId,
            mediaKind: 'photo',
            available: true,
          },
        },
        {
          id: '77777777-7777-4777-8777-777777777777',
          type: 'memory_commented',
          createdAt: '2026-12-16T09:00:00.000Z',
          readAt: null,
          actor: null,
          target: {
            kind: 'memory_activity',
            memoryId: MEMORY_ID,
            memoryTitle: 'Viaje a Oaxaca',
            mediaId: null,
            mediaKind: null,
            available: false,
          },
        },
      ],
      nextCursor: null,
      counts: { unread: 2, pendingRequests: 0, sent: 0 },
    }

    const listed = await service.list(USER_ID, { filter: 'all', limit: 20 })
    expect(listed.items[0]?.target).toEqual({
      kind: 'memory_activity',
      memoryId: MEMORY_ID,
      memoryTitle: 'Viaje a Oaxaca',
      mediaId,
      mediaKind: 'photo',
    })
    expect(listed.items[1]?.target).toEqual({ kind: 'unavailable' })
  })

  it('hydrates family invitation, membership and billing notifications and degrades unavailable ones', async () => {
    const repo = new FakeNotificationsRepository()
    const invitationId = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'
    repo.listResult = {
      recipientDisplayName: 'Ana Ruiz',
      items: [
        {
          id: NOTIF_ID,
          type: 'family_invitation_received',
          createdAt: '2026-12-16T10:00:00.000Z',
          readAt: null,
          actor: {
            userId: ACTOR_ID,
            displayName: 'Diego',
            username: 'diegomtz',
            avatarPath: null,
          },
          target: {
            kind: 'family_invitation',
            invitationId,
            status: 'pending',
            planName: 'Familiar',
          },
        },
        {
          id: 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',
          type: 'family_invitation_accepted',
          createdAt: '2026-12-16T09:00:00.000Z',
          readAt: null,
          actor: null,
          target: { kind: 'membership', available: false },
        },
        {
          id: 'cccccccc-cccc-4ccc-8ccc-cccccccccccc',
          type: 'subscription_payment_failed',
          createdAt: '2026-12-16T08:00:00.000Z',
          readAt: null,
          actor: null,
          target: {
            kind: 'billing',
            status: 'past_due',
            planName: 'Familiar',
            available: true,
          },
        },
      ],
      nextCursor: null,
      counts: { unread: 3, pendingRequests: 0, sent: 0 },
    }
    const service = new NotificationsService(repo, new FakeStorage(), new FakeAccessResolver())

    const listed = await service.list(USER_ID, { filter: 'all', limit: 20 })
    expect(listed.items[0]?.target).toEqual({
      kind: 'family_invitation',
      invitationId,
      status: 'pending',
      planName: 'Familiar',
    })
    expect(listed.items[1]?.target).toEqual({ kind: 'unavailable' })
    expect(listed.items[2]?.actor).toBeNull()
    expect(listed.items[2]?.target).toEqual({
      kind: 'billing',
      status: 'past_due',
      planName: 'Familiar',
    })
  })

  it('exposes reactionKind and actorsCount on memory_liked activity targets', async () => {
    const repo = new FakeNotificationsRepository()
    const access = new FakeAccessResolver()
    access.memoryAccess.set(MEMORY_ID, {
      role: 'owner',
      accountId: 'acc-1',
      highestAccessibleFolderId: null,
    })
    repo.listResult = {
      recipientDisplayName: 'Ana Ruiz',
      items: [
        {
          id: NOTIF_ID,
          type: 'memory_liked',
          createdAt: '2026-12-16T10:00:00.000Z',
          readAt: null,
          actor: null,
          target: {
            kind: 'memory_activity',
            memoryId: MEMORY_ID,
            memoryTitle: 'Viaje a Oaxaca',
            mediaId: null,
            mediaKind: null,
            available: true,
            reactionKind: 'love',
            actorsCount: 3,
          },
        },
      ],
      nextCursor: null,
      counts: { unread: 1, pendingRequests: 0, sent: 0 },
    }
    const service = new NotificationsService(repo, new FakeStorage(), access)

    const listed = await service.list(USER_ID, { filter: 'all', limit: 20 })
    expect(listed.items[0]?.target).toEqual({
      kind: 'memory_activity',
      memoryId: MEMORY_ID,
      memoryTitle: 'Viaje a Oaxaca',
      mediaId: null,
      mediaKind: null,
      reactionKind: 'love',
      actorsCount: 3,
    })
  })
})

describe('memoryLikedPayloadSchema and mergeLikeToPayload', () => {
  it('applies defaults for legacy payloads and merges unique actors', () => {
    const legacy = memoryLikedPayloadSchema.parse({
      actorUserId: ACTOR_ID,
      memoryId: MEMORY_ID,
      mediaId: null,
    })
    expect(legacy).toEqual({
      actorUserId: ACTOR_ID,
      memoryId: MEMORY_ID,
      mediaId: null,
      reactionKind: 'like',
      actorUserIds: [],
      actorsCount: 1,
    })

    const thirdActorId = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'
    const mergedFirst = mergeLikeToPayload(legacy, thirdActorId, 'wow')
    expect(mergedFirst).toEqual({
      actorUserId: thirdActorId,
      memoryId: MEMORY_ID,
      mediaId: null,
      reactionKind: 'wow',
      actorUserIds: [ACTOR_ID, thirdActorId],
      actorsCount: 2,
    })

    const mergedDuplicate = mergeLikeToPayload(mergedFirst, ACTOR_ID, 'haha')
    expect(mergedDuplicate).toEqual({
      actorUserId: ACTOR_ID,
      memoryId: MEMORY_ID,
      mediaId: null,
      reactionKind: 'haha',
      actorUserIds: [ACTOR_ID, thirdActorId],
      actorsCount: 2,
    })

    const built = buildNotificationPayload({
      type: 'memory_liked',
      userId: USER_ID,
      actorUserId: ACTOR_ID,
      memoryId: MEMORY_ID,
      mediaId: null,
      reactionKind: 'love',
    })
    expect(built).toEqual({
      actorUserId: ACTOR_ID,
      memoryId: MEMORY_ID,
      mediaId: null,
      reactionKind: 'love',
      actorUserIds: [ACTOR_ID],
      actorsCount: 1,
    })
  })
})

describe('PrismaNotificationsRepository', () => {
  it('computes counts.sent from pending outgoing link requests and visible email invitations', async () => {
    const linkRequestCalls: unknown[] = []
    const emailInvitationCalls: unknown[] = []
    const prisma = {
      user: { findUnique: () => Promise.resolve({ displayName: 'Ana Ruiz' }) },
      notification: {
        count: () => Promise.resolve(4),
        findMany: () => Promise.resolve([]),
      },
      personLinkRequest: {
        findMany: () => Promise.resolve([]),
        count: (args: unknown) => {
          linkRequestCalls.push(args)
          return Promise.resolve(2)
        },
      },
      emailInvitation: {
        count: (args: unknown) => {
          emailInvitationCalls.push(args)
          return Promise.resolve(3)
        },
      },
    } as unknown as PrismaClient

    const repo = new PrismaNotificationsRepository(prisma)
    const before = Date.now()
    const result = await repo.listByUser(USER_ID, { filter: 'all', limit: 20 })

    expect(result.counts).toEqual({ unread: 4, pendingRequests: 0, sent: 5 })
    expect(linkRequestCalls).toEqual([{ where: { fromUserId: USER_ID, status: 'pending' } }])
    expect(emailInvitationCalls).toHaveLength(1)
    const emailWhere = (
      emailInvitationCalls[0] as {
        where: {
          fromUserId: string
          dismissedAt: null
          createdAt: { gte: Date }
          OR: unknown[]
        }
      }
    ).where
    expect(emailWhere.fromUserId).toBe(USER_ID)
    expect(emailWhere.dismissedAt).toBeNull()
    expect(emailWhere.OR).toEqual([{ personId: null }, { person: { linkedUserId: null } }])
    const thirtyDaysMs = 30 * 24 * 60 * 60 * 1000
    const diff = before - emailWhere.createdAt.gte.getTime()
    expect(diff).toBeGreaterThanOrEqual(thirtyDaysMs - 1000)
    expect(diff).toBeLessThanOrEqual(thirtyDaysMs + 1000)
  })

  it('groups unread memory_liked notifications and keeps read anti-spam dedupe', async () => {
    const secondActorId = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'
    const thirdActorId = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb'
    const since = new Date('2026-12-21T00:00:00.000Z')

    interface StoredRow {
      id: string
      readAt: Date | null
      payload: unknown
      createdAt: Date
    }

    const createRepo = (rows: StoredRow[]) => {
      const created: unknown[] = []
      const updated: { where: unknown; data: { payload: unknown; createdAt: Date } }[] = []
      const tx = {
        $executeRaw: () => Promise.resolve(0),
        notification: {
          findMany: () => Promise.resolve(rows),
          update: (args: { where: unknown; data: { payload: unknown; createdAt: Date } }) => {
            updated.push(args)
            return Promise.resolve({})
          },
          create: (args: { data: unknown }) => {
            created.push(args.data)
            return Promise.resolve({})
          },
        },
      }
      const prisma = {
        $transaction: (fn: (client: typeof tx) => Promise<void>) => fn(tx),
      } as unknown as PrismaClient
      return { repo: new PrismaNotificationsRepository(prisma), created, updated }
    }

    const freshCase = createRepo([])
    await freshCase.repo.createMemoryLikeIfNotRecent(
      {
        type: 'memory_liked',
        userId: USER_ID,
        actorUserId: ACTOR_ID,
        memoryId: MEMORY_ID,
        mediaId: null,
        reactionKind: 'love',
      },
      since,
    )
    expect(freshCase.created).toEqual([
      {
        userId: USER_ID,
        type: 'memory_liked',
        payload: {
          actorUserId: ACTOR_ID,
          memoryId: MEMORY_ID,
          mediaId: null,
          reactionKind: 'love',
          actorUserIds: [ACTOR_ID],
          actorsCount: 1,
        },
      },
    ])

    const groupCase = createRepo([
      {
        id: NOTIF_ID,
        readAt: null,
        createdAt: new Date('2026-12-22T01:00:00.000Z'),
        payload: {
          actorUserId: ACTOR_ID,
          memoryId: MEMORY_ID,
          mediaId: null,
          reactionKind: 'like',
          actorUserIds: [ACTOR_ID],
          actorsCount: 1,
        },
      },
    ])
    const beforeGroup = Date.now()
    await groupCase.repo.createMemoryLikeIfNotRecent(
      {
        type: 'memory_liked',
        userId: USER_ID,
        actorUserId: secondActorId,
        memoryId: MEMORY_ID,
        mediaId: null,
        reactionKind: 'wow',
      },
      since,
    )
    expect(groupCase.created).toHaveLength(0)
    expect(groupCase.updated).toHaveLength(1)
    expect(groupCase.updated[0]?.where).toEqual({ id: NOTIF_ID })
    expect(groupCase.updated[0]?.data.payload).toEqual({
      actorUserId: secondActorId,
      memoryId: MEMORY_ID,
      mediaId: null,
      reactionKind: 'wow',
      actorUserIds: [ACTOR_ID, secondActorId],
      actorsCount: 2,
    })
    expect(groupCase.updated[0]?.data.createdAt.getTime()).toBeGreaterThanOrEqual(beforeGroup)

    const readRows: StoredRow[] = [
      {
        id: NOTIF_ID,
        readAt: new Date('2026-12-22T02:00:00.000Z'),
        createdAt: new Date('2026-12-22T01:00:00.000Z'),
        payload: {
          actorUserId: ACTOR_ID,
          memoryId: MEMORY_ID,
          mediaId: null,
          reactionKind: 'like',
          actorUserIds: [ACTOR_ID],
          actorsCount: 1,
        },
      },
    ]
    const sameActorReadCase = createRepo(readRows)
    await sameActorReadCase.repo.createMemoryLikeIfNotRecent(
      {
        type: 'memory_liked',
        userId: USER_ID,
        actorUserId: ACTOR_ID,
        memoryId: MEMORY_ID,
        mediaId: null,
        reactionKind: 'haha',
      },
      since,
    )
    expect(sameActorReadCase.created).toHaveLength(0)
    expect(sameActorReadCase.updated).toHaveLength(0)

    const otherActorReadCase = createRepo(readRows)
    await otherActorReadCase.repo.createMemoryLikeIfNotRecent(
      {
        type: 'memory_liked',
        userId: USER_ID,
        actorUserId: thirdActorId,
        memoryId: MEMORY_ID,
        mediaId: null,
        reactionKind: 'sad',
      },
      since,
    )
    expect(otherActorReadCase.created).toHaveLength(1)
    expect(otherActorReadCase.created[0]).toEqual({
      userId: USER_ID,
      type: 'memory_liked',
      payload: {
        actorUserId: thirdActorId,
        memoryId: MEMORY_ID,
        mediaId: null,
        reactionKind: 'sad',
        actorUserIds: [thirdActorId],
        actorsCount: 1,
      },
    })
  })
})
