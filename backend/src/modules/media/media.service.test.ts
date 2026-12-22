import { describe, expect, it, vi } from 'vitest'
import type { AccessResolver } from '../../shared/access/access-resolver'
import type { LimitKey } from '../../shared/entitlements/entitlement-keys'
import type {
  Entitlements,
  EntitlementsProvider,
} from '../../shared/entitlements/entitlements-provider'
import { PlanEntitlements } from '../../shared/entitlements/plan-entitlements'
import type { NotificationsPublisher } from '../../shared/notifications/notifications-publisher'
import { EMPTY_VIEWER_IDENTITY_RESOLVER } from '../../shared/persons/viewer-identity-resolver'
import { createEmptyReactionCounts } from '../../shared/reactions/reaction-kinds'
import type { FileStorage, SignedUpload, StoredObjectStat } from '../../shared/storage/file-storage'
import { MEDIA_MAX_BATCH_FILES, MEDIA_MAX_BYTES_BY_KIND } from '../../shared/storage/media-rules'
import type { MediaRepository } from './media.repository'
import { MediaService } from './media.service'

const OWNER_ID = '11111111-1111-4111-8111-111111111111'
const GUEST_ID = '22222222-2222-4222-8222-222222222222'
const OWNER_ACCOUNT = '33333333-3333-4333-8333-333333333333'
const MEMORY_ID = '44444444-4444-4444-8444-444444444444'
const MEDIA_ID = '55555555-5555-4555-8555-555555555555'

function createFakeStorage(statResult: StoredObjectStat | null = null) {
  const deleted: string[] = []
  const storage: FileStorage = {
    createSignedUploadUrl: (path: string): Promise<SignedUpload> =>
      Promise.resolve({ path, uploadUrl: `https://storage.test/up/${path}`, token: 'tok' }),
    createSignedReadUrl: (path: string): Promise<string | null> =>
      Promise.resolve(`https://storage.test/${path}`),
    createSignedReadUrls: (paths: readonly string[]): Promise<ReadonlyMap<string, string>> =>
      Promise.resolve(new Map(paths.map((p) => [p, `https://storage.test/${p}`]))),
    stat: () => Promise.resolve(statResult),
    delete: (path: string) => {
      deleted.push(path)
      return Promise.resolve()
    },
  }
  return { storage, deleted }
}

function createPlan(used: number, max: number) {
  const getUsage = vi.fn().mockResolvedValue(used)
  const provider: EntitlementsProvider = {
    getEntitlements: (): Promise<Entitlements> =>
      Promise.resolve({
        features: new Set(),
        limits: new Map<LimitKey, number>([['storage_bytes', max]]),
      }),
    getUsage,
  }
  return { plan: new PlanEntitlements(provider), getUsage }
}

function createRepoMock(): {
  [K in keyof MediaRepository]: ReturnType<typeof vi.fn<MediaRepository[K]>>
} {
  return {
    listReadyByMemory: vi.fn(),
    findById: vi.fn(),
    createPendingBatch: vi.fn(),
    markReady: vi.fn(),
    deleteById: vi.fn(),
    deleteManyByIds: vi.fn(),
    listAccountMemberIds: vi.fn(),
  }
}

function createAccessMock(): {
  [K in keyof AccessResolver]: ReturnType<typeof vi.fn<AccessResolver[K]>>
} {
  return {
    resolveFolder: vi.fn(),
    resolveMemory: vi.fn(),
    getFolderChainRootToLeaf: vi.fn(),
    getInheritingSubtreeFolderIds: vi.fn(),
  }
}

describe('MediaService', () => {
  it('charges storage quota against the memory owner account when a contributor uploads', async () => {
    const repo = createRepoMock()
    const access = createAccessMock()
    access.resolveMemory.mockResolvedValue({
      role: 'contribute',
      accountId: OWNER_ACCOUNT,
      highestAccessibleFolderId: null,
    })
    const { plan, getUsage } = createPlan(1000, 100000)
    const memories = createFakeStorage()
    const avatars = createFakeStorage()
    const service = new MediaService(repo, access, plan, memories.storage, avatars.storage)

    const result = await service.createUploadBatch(GUEST_ID, MEMORY_ID, [
      { kind: 'photo', contentType: 'image/jpeg', sizeBytes: 4000 },
    ])

    expect(getUsage).toHaveBeenCalledWith(OWNER_ACCOUNT, 'storage_bytes')
    expect(repo.createPendingBatch).toHaveBeenCalledTimes(1)
    expect(result.items).toHaveLength(1)
    expect(result.items[0]?.path).toMatch(
      new RegExp(`^accounts/${OWNER_ACCOUNT}/memories/${MEMORY_ID}/[0-9a-f-]{36}\\.jpg$`),
    )
  })

  it('rejects batches exceeding limit, unsupported MIME types, oversized files, and over-quota batches', async () => {
    const repo = createRepoMock()
    const access = createAccessMock()
    access.resolveMemory.mockResolvedValue({
      role: 'owner',
      accountId: OWNER_ACCOUNT,
      highestAccessibleFolderId: null,
    })
    const { plan } = createPlan(9000, 10000)
    const service = new MediaService(
      repo,
      access,
      plan,
      createFakeStorage().storage,
      createFakeStorage().storage,
    )

    const tooMany = Array.from({ length: MEDIA_MAX_BATCH_FILES + 1 }, () => ({
      kind: 'photo' as const,
      contentType: 'image/jpeg',
      sizeBytes: 100,
    }))
    await expect(service.createUploadBatch(OWNER_ID, MEMORY_ID, tooMany)).rejects.toMatchObject({
      code: 'TOO_MANY_FILES',
    })

    await expect(
      service.createUploadBatch(OWNER_ID, MEMORY_ID, [
        { kind: 'photo', contentType: 'image/gif', sizeBytes: 100 },
      ]),
    ).rejects.toMatchObject({ code: 'MEDIA_TYPE_NOT_ALLOWED' })

    await expect(
      service.createUploadBatch(OWNER_ID, MEMORY_ID, [
        { kind: 'photo', contentType: 'image/jpeg', sizeBytes: MEDIA_MAX_BYTES_BY_KIND.photo + 1 },
      ]),
    ).rejects.toMatchObject({ code: 'FILE_TOO_LARGE', status: 413 })

    await expect(
      service.createUploadBatch(OWNER_ID, MEMORY_ID, [
        { kind: 'photo', contentType: 'image/jpeg', sizeBytes: 2000 },
      ]),
    ).rejects.toMatchObject({ code: 'PLAN_LIMIT_REACHED' })
  })

  it('forbids a contributor from deleting a ready file, but allows canceling their own pending upload', async () => {
    const repo = createRepoMock()
    const access = createAccessMock()
    access.resolveMemory.mockResolvedValue({
      role: 'contribute',
      accountId: OWNER_ACCOUNT,
      highestAccessibleFolderId: null,
    })
    const memories = createFakeStorage()
    const service = new MediaService(
      repo,
      access,
      createPlan(0, 100000).plan,
      memories.storage,
      createFakeStorage().storage,
    )

    repo.findById.mockResolvedValueOnce({
      id: MEDIA_ID,
      memoryId: MEMORY_ID,
      kind: 'photo',
      storageKey: 'accounts/a/memories/m/1.jpg',
      sizeBytes: 1000,
      status: 'ready',
      uploadedBy: { userId: GUEST_ID, displayName: 'Diego', avatarPath: null },
      isCover: false,
      counts: { comments: 0, likes: 0 },
      likedByMe: false,
      myReaction: null,
      reactionCounts: createEmptyReactionCounts(),
      createdAt: '2026-12-14T00:00:00.000Z',
    })
    await expect(service.remove(GUEST_ID, MEDIA_ID)).rejects.toMatchObject({
      code: 'FORBIDDEN',
      status: 403,
    })

    repo.findById.mockResolvedValueOnce({
      id: MEDIA_ID,
      memoryId: MEMORY_ID,
      kind: 'photo',
      storageKey: 'accounts/a/memories/m/pending.jpg',
      sizeBytes: 1000,
      status: 'pending',
      uploadedBy: { userId: GUEST_ID, displayName: 'Diego', avatarPath: null },
      isCover: false,
      counts: { comments: 0, likes: 0 },
      likedByMe: false,
      myReaction: null,
      reactionCounts: createEmptyReactionCounts(),
      createdAt: '2026-12-14T00:00:00.000Z',
    })
    repo.deleteById.mockResolvedValueOnce('accounts/a/memories/m/pending.jpg')
    await service.remove(GUEST_ID, MEDIA_ID)
    expect(memories.deleted).toEqual(['accounts/a/memories/m/pending.jpg'])
  })

  it('rejects completeUpload with MEDIA_NOT_UPLOADED when the file is missing from storage', async () => {
    const repo = createRepoMock()
    const access = createAccessMock()
    access.resolveMemory.mockResolvedValue({
      role: 'owner',
      accountId: OWNER_ACCOUNT,
      highestAccessibleFolderId: null,
    })
    repo.findById.mockResolvedValue({
      id: MEDIA_ID,
      memoryId: MEMORY_ID,
      kind: 'photo',
      storageKey: 'accounts/a/memories/m/missing.jpg',
      sizeBytes: 1000,
      status: 'pending',
      uploadedBy: { userId: OWNER_ID, displayName: 'Ana', avatarPath: null },
      isCover: false,
      counts: { comments: 0, likes: 0 },
      likedByMe: false,
      myReaction: null,
      reactionCounts: createEmptyReactionCounts(),
      createdAt: '2026-12-14T00:00:00.000Z',
    })
    const service = new MediaService(
      repo,
      access,
      createPlan(0, 100000).plan,
      createFakeStorage(null).storage,
      createFakeStorage().storage,
    )

    await expect(service.completeUpload(OWNER_ID, MEDIA_ID)).rejects.toMatchObject({
      code: 'MEDIA_NOT_UPLOADED',
    })
  })

  it('notifies the account owners, never the uploader, when a completed upload becomes ready', async () => {
    const pendingVideo = {
      id: MEDIA_ID,
      memoryId: MEMORY_ID,
      kind: 'video' as const,
      storageKey: 'accounts/a/memories/m/clip.mp4',
      sizeBytes: 1000,
      status: 'pending' as const,
      uploadedBy: { userId: GUEST_ID, displayName: 'Diego', avatarPath: null },
      isCover: false,
      counts: { comments: 0, likes: 0 },
      likedByMe: false,
      myReaction: null,
      reactionCounts: createEmptyReactionCounts(),
      createdAt: '2026-12-14T00:00:00.000Z',
    }
    const repo = createRepoMock()
    const access = createAccessMock()
    access.resolveMemory.mockResolvedValue({
      role: 'contribute',
      accountId: OWNER_ACCOUNT,
      highestAccessibleFolderId: null,
    })
    repo.findById.mockResolvedValue(pendingVideo)
    repo.markReady.mockResolvedValue({
      item: { ...pendingVideo, status: 'ready' },
      transitioned: true,
    })
    repo.listAccountMemberIds.mockResolvedValue([OWNER_ID, GUEST_ID])
    const publish = vi.fn<NotificationsPublisher['publish']>().mockResolvedValue(undefined)
    const service = new MediaService(
      repo,
      access,
      createPlan(0, 100000).plan,
      createFakeStorage({ sizeBytes: 1000, contentType: null }).storage,
      createFakeStorage().storage,
      EMPTY_VIEWER_IDENTITY_RESOLVER,
      { publish },
    )

    await service.completeUpload(GUEST_ID, MEDIA_ID)

    expect(repo.listAccountMemberIds).toHaveBeenCalledWith(OWNER_ACCOUNT)
    expect(publish).toHaveBeenCalledTimes(1)
    expect(publish).toHaveBeenCalledWith({
      type: 'memory_media_added',
      userId: OWNER_ID,
      actorUserId: GUEST_ID,
      memoryId: MEMORY_ID,
      mediaKind: 'video',
    })
  })

  it('keeps the upload successful when publishing the notification fails', async () => {
    const pendingPhoto = {
      id: MEDIA_ID,
      memoryId: MEMORY_ID,
      kind: 'photo' as const,
      storageKey: 'accounts/a/memories/m/photo.jpg',
      sizeBytes: 1000,
      status: 'pending' as const,
      uploadedBy: { userId: GUEST_ID, displayName: 'Diego', avatarPath: null },
      isCover: false,
      counts: { comments: 0, likes: 0 },
      likedByMe: false,
      myReaction: null,
      reactionCounts: createEmptyReactionCounts(),
      createdAt: '2026-12-14T00:00:00.000Z',
    }
    const repo = createRepoMock()
    const access = createAccessMock()
    access.resolveMemory.mockResolvedValue({
      role: 'contribute',
      accountId: OWNER_ACCOUNT,
      highestAccessibleFolderId: null,
    })
    repo.findById.mockResolvedValue(pendingPhoto)
    repo.markReady.mockResolvedValue({
      item: { ...pendingPhoto, status: 'ready' },
      transitioned: true,
    })
    repo.listAccountMemberIds.mockResolvedValue([OWNER_ID])
    const publish = vi
      .fn<NotificationsPublisher['publish']>()
      .mockRejectedValue(new Error('db down'))
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined)
    const service = new MediaService(
      repo,
      access,
      createPlan(0, 100000).plan,
      createFakeStorage({ sizeBytes: 1000, contentType: null }).storage,
      createFakeStorage().storage,
      EMPTY_VIEWER_IDENTITY_RESOLVER,
      { publish },
    )

    const result = await service.completeUpload(GUEST_ID, MEDIA_ID)

    expect(result.id).toBe(MEDIA_ID)
    expect(warn).toHaveBeenCalledTimes(1)
    warn.mockRestore()
  })

  it('skips duplicate notifications when a concurrent completeUpload already transitioned the media', async () => {
    const pendingPhoto = {
      id: MEDIA_ID,
      memoryId: MEMORY_ID,
      kind: 'photo' as const,
      storageKey: 'accounts/a/memories/m/photo.jpg',
      sizeBytes: 1000,
      status: 'pending' as const,
      uploadedBy: { userId: GUEST_ID, displayName: 'Diego', avatarPath: null },
      isCover: false,
      counts: { comments: 0, likes: 0 },
      likedByMe: false,
      myReaction: null,
      reactionCounts: createEmptyReactionCounts(),
      createdAt: '2026-12-14T00:00:00.000Z',
    }
    const repo = createRepoMock()
    const access = createAccessMock()
    access.resolveMemory.mockResolvedValue({
      role: 'contribute',
      accountId: OWNER_ACCOUNT,
      highestAccessibleFolderId: null,
    })
    repo.findById.mockResolvedValue(pendingPhoto)
    repo.markReady.mockResolvedValue({
      item: { ...pendingPhoto, status: 'ready' },
      transitioned: false,
    })
    const publish = vi.fn<NotificationsPublisher['publish']>().mockResolvedValue(undefined)
    const service = new MediaService(
      repo,
      access,
      createPlan(0, 100000).plan,
      createFakeStorage({ sizeBytes: 1000, contentType: null }).storage,
      createFakeStorage().storage,
      EMPTY_VIEWER_IDENTITY_RESOLVER,
      { publish },
    )

    await service.completeUpload(GUEST_ID, MEDIA_ID)

    expect(publish).not.toHaveBeenCalled()
  })

  it('forwards reactionCounts, myReaction, and likedByMe when listing media', async () => {
    const repo = createRepoMock()
    const access = createAccessMock()
    access.resolveMemory.mockResolvedValue({
      role: 'owner',
      accountId: OWNER_ACCOUNT,
      highestAccessibleFolderId: null,
    })
    repo.listReadyByMemory.mockResolvedValue({
      items: [
        {
          id: MEDIA_ID,
          memoryId: MEMORY_ID,
          kind: 'photo',
          storageKey: 'accounts/a/memories/m/1.jpg',
          sizeBytes: 1000,
          status: 'ready',
          uploadedBy: { userId: OWNER_ID, displayName: 'Ana', avatarPath: null },
          isCover: false,
          counts: { comments: 2, likes: 3 },
          likedByMe: true,
          myReaction: 'love',
          reactionCounts: { like: 1, love: 2, haha: 0, sad: 0, wow: 0 },
          createdAt: '2026-12-14T00:00:00.000Z',
        },
      ],
      nextCursor: null,
    })
    const service = new MediaService(
      repo,
      access,
      createPlan(0, 100000).plan,
      createFakeStorage().storage,
      createFakeStorage().storage,
    )

    const result = await service.listForMemory(OWNER_ID, MEMORY_ID, { limit: 30 })

    expect(result.items[0]).toMatchObject({
      id: MEDIA_ID,
      isCover: false,
      counts: { comments: 2, likes: 3 },
      likedByMe: true,
      myReaction: 'love',
      reactionCounts: { like: 1, love: 2, haha: 0, sad: 0, wow: 0 },
    })
  })
})
