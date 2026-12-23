import { describe, expect, it, vi } from 'vitest'
import type { AccessResolver } from '../../shared/access/access-resolver'
import type { NotificationsPublisher } from '../../shared/notifications/notifications-publisher'
import { createEmptyReactionCounts } from '../../shared/reactions/reaction-kinds'
import { COVER_MAX_BYTES, isOwnedCoverStorageKey } from '../../shared/storage/cover-rules'
import type { FileStorage, SignedUpload } from '../../shared/storage/file-storage'
import type { MemoriesRepository } from './memories.repository'
import { MemoriesService } from './memories.service'

const USER_ID = '11111111-1111-4111-8111-111111111111'
const ACCOUNT_ID = '22222222-2222-4222-8222-222222222222'
const FOLDER_ID = '33333333-3333-4333-8333-333333333333'
const MEMORY_ID = '44444444-4444-4444-8444-444444444444'
const MEDIA_ID = '55555555-5555-4555-8555-555555555555'
const COVER_ID = '77777777-7777-4777-8777-777777777777'
const OTHER_COVER_ID = '88888888-8888-4888-8888-888888888888'
const COVER_KEY = `accounts/${ACCOUNT_ID}/covers/memories/${MEMORY_ID}/${COVER_ID}.jpg`
const OTHER_COVER_KEY = `accounts/${ACCOUNT_ID}/covers/memories/${MEMORY_ID}/${OTHER_COVER_ID}.webp`

function createFakeStorage(prefix: string) {
  const deleted: string[] = []
  const createSignedUploadUrl = vi.fn<FileStorage['createSignedUploadUrl']>(
    (path: string): Promise<SignedUpload> =>
      Promise.resolve({ path, uploadUrl: `https://${prefix}.test/up/${path}`, token: 't' }),
  )
  const createSignedReadUrl = vi.fn<FileStorage['createSignedReadUrl']>(
    (path: string): Promise<string | null> => Promise.resolve(`https://${prefix}.test/${path}`),
  )
  const createSignedReadUrls = vi.fn<FileStorage['createSignedReadUrls']>(
    (paths: readonly string[]): Promise<ReadonlyMap<string, string>> =>
      Promise.resolve(new Map(paths.map((p) => [p, `https://${prefix}.test/${p}`]))),
  )
  const stat = vi.fn<FileStorage['stat']>(() => Promise.resolve(null))
  const del = vi.fn<FileStorage['delete']>((path: string) => {
    deleted.push(path)
    return Promise.resolve()
  })
  const storage: FileStorage = {
    createSignedUploadUrl,
    createSignedReadUrl,
    createSignedReadUrls,
    stat,
    delete: del,
  }
  return { storage, deleted, createSignedUploadUrl, stat, del }
}

function createRepoMock(): {
  [K in keyof MemoriesRepository]: ReturnType<typeof vi.fn<MemoriesRepository[K]>>
} {
  return {
    listSubtreeFolderIds: vi.fn(),
    listYears: vi.fn(),
    listByAccount: vi.fn(),
    listForPerson: vi.fn(),
    listDatedCandidates: vi.fn(),
    findCardsWithOwner: vi.fn(),
    findDetailById: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
    remove: vi.fn(),
    replaceMentions: vi.fn(),
    setCover: vi.fn(),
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

describe('MemoriesService', () => {
  it('rejects future happenedAt dates on create', async () => {
    const repo = createRepoMock()
    const access = createAccessMock()
    const memories = createFakeStorage('memories')
    const avatars = createFakeStorage('avatars')
    const service = new MemoriesService(
      repo,
      access,
      memories.storage,
      avatars.storage,
      () => new Date('2026-12-15T12:00:00.000Z'),
    )

    await expect(
      service.create(USER_ID, ACCOUNT_ID, {
        folderId: FOLDER_ID,
        title: 'Futuro',
        description: null,
        happenedAt: '2026-12-16',
        place: null,
        emotions: [],
        mentionPersonIds: [],
      }),
    ).rejects.toMatchObject({ code: 'VALIDATION_ERROR' })
    expect(repo.create).not.toHaveBeenCalled()
  })

  it('sanitizes and caps emotions on create and update', async () => {
    const repo = createRepoMock()
    const access = createAccessMock()
    access.resolveMemory.mockResolvedValue({
      role: 'owner',
      accountId: ACCOUNT_ID,
      highestAccessibleFolderId: FOLDER_ID,
    })
    access.getFolderChainRootToLeaf.mockResolvedValue([
      { id: FOLDER_ID, name: 'Familia', parentId: null, inheritsAccess: true },
    ])
    repo.create.mockResolvedValueOnce({ status: 'created', memoryId: MEMORY_ID })
    repo.update.mockResolvedValueOnce({ status: 'updated' })
    repo.findDetailById.mockResolvedValue({
      id: MEMORY_ID,
      accountId: ACCOUNT_ID,
      title: 'Graduación',
      description: null,
      happenedAt: null,
      place: null,
      emotions: ['alegria', 'orgullo', 'gratitud', 'ternura', 'euforia'],
      folder: { id: FOLDER_ID, name: 'Familia' },
      owner: { userId: USER_ID, displayName: 'Ana Ruiz', username: 'ana.ruiz', avatarPath: null },
      cover: null,
      mentions: [],
      counts: { photos: 0, videos: 0, audios: 0, comments: 0, likes: 0 },
      likes: {
        likedByMe: false,
        myReaction: null,
        reactionCounts: createEmptyReactionCounts(),
        preview: [],
      },
      contributions: [],
      storageBytes: 0,
      access: null,
      createdAt: '2026-12-01T00:00:00.000Z',
      updatedAt: '2026-12-01T00:00:00.000Z',
    })
    const service = new MemoriesService(
      repo,
      access,
      createFakeStorage('memories').storage,
      createFakeStorage('avatars').storage,
    )

    await service.create(USER_ID, ACCOUNT_ID, {
      folderId: FOLDER_ID,
      title: 'Graduación',
      description: null,
      happenedAt: null,
      place: null,
      emotions: ['alegria', 'alegria', 'orgullo', 'gratitud', 'ternura', 'euforia', 'serenidad'],
      mentionPersonIds: [],
    })

    expect(repo.create).toHaveBeenCalledWith(
      expect.objectContaining({
        emotions: ['alegria', 'orgullo', 'gratitud', 'ternura', 'euforia'],
      }),
    )

    await service.update(USER_ID, ACCOUNT_ID, MEMORY_ID, {
      emotions: ['nostalgia', 'nostalgia', 'melancolia'],
    })

    expect(repo.update).toHaveBeenCalledWith(ACCOUNT_ID, MEMORY_ID, {
      emotions: ['nostalgia', 'melancolia'],
    })
  })

  it('hides mentions, storageBytes and access when a guest reads a memory detail', async () => {
    const repo = createRepoMock()
    const access = createAccessMock()
    access.resolveMemory.mockResolvedValue({
      role: 'contribute',
      accountId: 'other-account',
      highestAccessibleFolderId: null,
    })
    access.getFolderChainRootToLeaf.mockResolvedValue([
      { id: FOLDER_ID, name: 'Privada', parentId: null, inheritsAccess: true },
    ])
    repo.findDetailById.mockResolvedValue({
      id: MEMORY_ID,
      accountId: 'other-account',
      title: 'Los 60 de mamá',
      description: 'Gran día',
      happenedAt: '2025-12-14',
      place: 'Toluca',
      emotions: ['alegria', 'nostalgia'],
      folder: { id: FOLDER_ID, name: 'Privada' },
      owner: { userId: 'owner-1', displayName: 'Ana Ruiz', username: 'ana.ruiz', avatarPath: null },
      cover: null,
      mentions: [{ personId: 'p-1', displayName: 'Mamá', avatarPath: null }],
      counts: { photos: 1, videos: 0, audios: 0, comments: 0, likes: 3 },
      likes: {
        likedByMe: true,
        myReaction: 'love',
        reactionCounts: { like: 1, love: 2, haha: 0, sad: 0, wow: 0 },
        preview: [],
      },
      contributions: [],
      storageBytes: 4096,
      access: {
        viewMode: 'selected',
        uploadMode: 'selected',
        isPublic: false,
        inherited: null,
        direct: { comment: 0, contribute: 1 },
        peopleCount: 1,
        preview: [],
      },
      createdAt: '2026-12-01T00:00:00.000Z',
      updatedAt: '2026-12-01T00:00:00.000Z',
    })
    const service = new MemoriesService(
      repo,
      access,
      createFakeStorage('memories').storage,
      createFakeStorage('avatars').storage,
    )

    const detail = await service.getById(USER_ID, MEMORY_ID)

    expect(detail.emotions).toEqual(['alegria', 'nostalgia'])
    expect(detail.likes).toEqual({
      likedByMe: true,
      myReaction: 'love',
      reactionCounts: { like: 1, love: 2, haha: 0, sad: 0, wow: 0 },
      preview: [],
    })
    expect(detail.mentions).toBeNull()
    expect(detail.storageBytes).toBeNull()
    expect(detail.access).toBeNull()
    expect(detail.breadcrumbs).toEqual([])
    expect(detail.folder).toEqual({ id: FOLDER_ID, name: null })
    expect(detail.viewer.canUpload).toBe(true)
    expect(detail.viewer.canEdit).toBe(false)
    expect(detail.viewer.canDeleteMedia).toBe(false)
  })

  it('deletes storage objects including coverStorageKey after removing a memory and handles INVALID_COVER', async () => {
    const repo = createRepoMock()
    const access = createAccessMock()
    access.resolveMemory.mockResolvedValue({
      role: 'owner',
      accountId: ACCOUNT_ID,
      highestAccessibleFolderId: FOLDER_ID,
    })
    const memories = createFakeStorage('memories')
    const service = new MemoriesService(
      repo,
      access,
      memories.storage,
      createFakeStorage('avatars').storage,
    )

    repo.setCover.mockResolvedValueOnce({ status: 'invalid_cover' })
    await expect(
      service.setCover(USER_ID, ACCOUNT_ID, MEMORY_ID, { mediaId: MEDIA_ID }),
    ).rejects.toMatchObject({
      code: 'INVALID_COVER',
    })

    repo.remove.mockResolvedValueOnce({
      status: 'deleted',
      storageKeys: ['accounts/a/memories/m/1.jpg', 'accounts/a/memories/m/2.mp4', COVER_KEY],
    })
    await service.remove(USER_ID, ACCOUNT_ID, MEMORY_ID)
    expect(memories.deleted).toEqual([
      'accounts/a/memories/m/1.jpg',
      'accounts/a/memories/m/2.mp4',
      COVER_KEY,
    ])
  })

  it('validates content type and size when generating memory cover upload URLs', async () => {
    const repo = createRepoMock()
    const access = createAccessMock()
    access.resolveMemory.mockResolvedValueOnce(null)
    const memories = createFakeStorage('memories')
    const service = new MemoriesService(
      repo,
      access,
      memories.storage,
      createFakeStorage('avatars').storage,
    )

    await expect(
      service.createCoverUploadUrl(USER_ID, ACCOUNT_ID, MEMORY_ID, {
        contentType: 'image/jpeg',
        sizeBytes: 1024,
      }),
    ).rejects.toMatchObject({ code: 'NOT_FOUND', status: 404 })

    access.resolveMemory.mockResolvedValue({
      role: 'owner',
      accountId: ACCOUNT_ID,
      highestAccessibleFolderId: FOLDER_ID,
    })

    await expect(
      service.createCoverUploadUrl(USER_ID, ACCOUNT_ID, MEMORY_ID, {
        contentType: 'image/gif',
        sizeBytes: 1024,
      }),
    ).rejects.toMatchObject({ code: 'MEDIA_TYPE_NOT_ALLOWED', status: 400 })

    await expect(
      service.createCoverUploadUrl(USER_ID, ACCOUNT_ID, MEMORY_ID, {
        contentType: 'image/jpeg',
        sizeBytes: COVER_MAX_BYTES + 1,
      }),
    ).rejects.toMatchObject({ code: 'FILE_TOO_LARGE', status: 413 })

    const result = await service.createCoverUploadUrl(USER_ID, ACCOUNT_ID, MEMORY_ID, {
      contentType: 'image/png',
      sizeBytes: 2048,
    })

    expect(isOwnedCoverStorageKey(result.storageKey, ACCOUNT_ID, 'memories', MEMORY_ID)).toBe(true)
    expect(result.storageKey.endsWith('.png')).toBe(true)
    expect(result.uploadUrl).toBe(`https://memories.test/up/${result.storageKey}`)
    expect(result.expiresIn).toBeGreaterThan(0)
    expect(memories.createSignedUploadUrl).toHaveBeenCalledWith(result.storageKey)
  })

  it('sets an independent cover from storageKey, rejects invalid states, and deletes replaced covers', async () => {
    const repo = createRepoMock()
    const access = createAccessMock()
    access.resolveMemory.mockResolvedValue({
      role: 'owner',
      accountId: ACCOUNT_ID,
      highestAccessibleFolderId: FOLDER_ID,
    })
    const memories = createFakeStorage('memories')
    const service = new MemoriesService(
      repo,
      access,
      memories.storage,
      createFakeStorage('avatars').storage,
    )

    await expect(
      service.setCover(USER_ID, ACCOUNT_ID, MEMORY_ID, {
        mediaId: MEDIA_ID,
        storageKey: COVER_KEY,
      }),
    ).rejects.toMatchObject({ code: 'INVALID_COVER', status: 400 })

    await expect(
      service.setCover(USER_ID, ACCOUNT_ID, MEMORY_ID, {
        storageKey: `accounts/other/covers/memories/${MEMORY_ID}/${COVER_ID}.jpg`,
      }),
    ).rejects.toMatchObject({ code: 'INVALID_COVER', status: 400 })

    memories.stat.mockResolvedValueOnce(null)
    await expect(
      service.setCover(USER_ID, ACCOUNT_ID, MEMORY_ID, { storageKey: COVER_KEY }),
    ).rejects.toMatchObject({ code: 'MEDIA_NOT_UPLOADED', status: 409 })

    memories.stat.mockResolvedValueOnce({
      sizeBytes: 1024,
      contentType: 'image/jpeg',
    })
    repo.setCover.mockResolvedValueOnce({
      status: 'updated',
      cover: { mediaId: null, storageKey: COVER_KEY, isAuto: false },
      previousCoverStorageKey: OTHER_COVER_KEY,
    })

    const updated = await service.setCover(USER_ID, ACCOUNT_ID, MEMORY_ID, {
      storageKey: COVER_KEY,
    })

    expect(repo.setCover).toHaveBeenCalledWith(ACCOUNT_ID, MEMORY_ID, {
      mediaId: null,
      storageKey: COVER_KEY,
    })
    expect(updated.cover).toEqual({
      mediaId: null,
      url: `https://memories.test/${COVER_KEY}`,
      isAuto: false,
    })
    expect(memories.del).toHaveBeenCalledWith(OTHER_COVER_KEY)

    memories.del.mockClear()
    repo.setCover.mockResolvedValueOnce({
      status: 'updated',
      cover: { mediaId: MEDIA_ID, storageKey: 'accounts/a/memories/m/photo.jpg', isAuto: false },
      previousCoverStorageKey: COVER_KEY,
    })
    const switchedToMedia = await service.setCover(USER_ID, ACCOUNT_ID, MEMORY_ID, {
      mediaId: MEDIA_ID,
    })
    expect(switchedToMedia.cover).toEqual({
      mediaId: MEDIA_ID,
      url: 'https://memories.test/accounts/a/memories/m/photo.jpg',
      isAuto: false,
    })
    expect(memories.del).toHaveBeenCalledWith(COVER_KEY)

    memories.del.mockClear()
    memories.stat.mockResolvedValueOnce({
      sizeBytes: 1024,
      contentType: 'image/jpeg',
    })
    repo.setCover.mockResolvedValueOnce({
      status: 'updated',
      cover: { mediaId: null, storageKey: COVER_KEY, isAuto: false },
      previousCoverStorageKey: COVER_KEY,
    })
    await service.setCover(USER_ID, ACCOUNT_ID, MEMORY_ID, { storageKey: COVER_KEY })
    expect(memories.del).not.toHaveBeenCalled()
  })

  it('returns on-this-day memories with years ago and who owns them', async () => {
    const repo = createRepoMock()
    const sharedMemoryId = '66666666-6666-4666-8666-666666666666'
    repo.listDatedCandidates.mockResolvedValue([
      { id: MEMORY_ID, happenedAt: '2025-12-15' },
      { id: sharedMemoryId, happenedAt: '2022-12-15' },
      { id: 'later', happenedAt: '2024-07-01' },
    ])
    const card = (id: string) => ({
      id,
      title: 'Posada',
      description: null,
      happenedAt: '2025-12-15',
      place: null,
      folder: { id: FOLDER_ID, path: null },
      cover: null,
      counts: { photos: 0, videos: 0, audios: 0, comments: 0, likes: 0 },
      access: null,
      createdAt: '2025-12-16T00:00:00.000Z',
    })
    repo.findCardsWithOwner.mockResolvedValue(
      new Map([
        [
          MEMORY_ID,
          {
            card: card(MEMORY_ID),
            owner: { userId: USER_ID, displayName: 'Ana Ruiz', avatarPath: null },
          },
        ],
        [
          sharedMemoryId,
          {
            card: card(sharedMemoryId),
            owner: { userId: 'diego', displayName: 'Diego Martínez', avatarPath: null },
          },
        ],
      ]),
    )
    const service = new MemoriesService(
      repo,
      createAccessMock(),
      createFakeStorage('memories').storage,
      createFakeStorage('avatars').storage,
    )

    const result = await service.onThisDay(USER_ID, ACCOUNT_ID, { date: '2026-12-15' })

    expect(repo.findCardsWithOwner).toHaveBeenCalledWith([MEMORY_ID, sharedMemoryId], ACCOUNT_ID)
    expect(result.match).toBe('day')
    expect(result.emptyReason).toBeNull()
    expect(result.items.map((item) => [item.card.id, item.yearsAgo, item.isMine])).toEqual([
      [MEMORY_ID, 1, true],
      [sharedMemoryId, 4, false],
    ])
    expect(result.items[1]?.owner.displayName).toBe('Diego Martínez')
  })

  it('does not load cards when there is nothing to show on this day', async () => {
    const repo = createRepoMock()
    repo.listDatedCandidates.mockResolvedValue([])
    const service = new MemoriesService(
      repo,
      createAccessMock(),
      createFakeStorage('memories').storage,
      createFakeStorage('avatars').storage,
    )

    const result = await service.onThisDay(USER_ID, ACCOUNT_ID, { date: '2026-12-15' })

    expect(result).toEqual({ match: 'none', emptyReason: 'no_memories', items: [] })
    expect(repo.findCardsWithOwner).not.toHaveBeenCalled()
  })

  it('validates and forwards privacy block on create and publishes notifications', async () => {
    const repo = createRepoMock()
    const access = createAccessMock()
    const publish = vi.fn<NotificationsPublisher['publish']>().mockResolvedValue()
    const service = new MemoriesService(
      repo,
      access,
      createFakeStorage('memories').storage,
      createFakeStorage('avatars').storage,
      undefined,
      undefined,
      undefined,
      { publish },
    )

    await expect(
      service.create(USER_ID, ACCOUNT_ID, {
        folderId: FOLDER_ID,
        title: 'Inválido',
        description: null,
        happenedAt: null,
        place: null,
        emotions: [],
        mentionPersonIds: [],
        privacy: {
          viewMode: 'only_me',
          uploadMode: 'contacts',
          viewGrants: [],
          uploadGrants: [],
          public: false,
        },
      }),
    ).rejects.toMatchObject({ code: 'VALIDATION_ERROR' })
    expect(repo.create).not.toHaveBeenCalled()

    const personA = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'
    const tagB = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb'
    const guestUserId = 'cccccccc-cccc-4ccc-8ccc-cccccccccccc'
    const collabUserId = 'dddddddd-dddd-4ddd-8ddd-dddddddddddd'
    access.resolveMemory.mockResolvedValue({
      role: 'owner',
      accountId: ACCOUNT_ID,
      highestAccessibleFolderId: FOLDER_ID,
    })
    access.getFolderChainRootToLeaf.mockResolvedValue([
      { id: FOLDER_ID, name: 'Familia', parentId: null, inheritsAccess: true },
    ])
    repo.create.mockResolvedValueOnce({
      status: 'created',
      memoryId: MEMORY_ID,
      newlySharedUserIds: [guestUserId],
      newlyCollabUserIds: [collabUserId],
    })
    repo.findDetailById.mockResolvedValueOnce({
      id: MEMORY_ID,
      accountId: ACCOUNT_ID,
      title: 'Privado',
      description: null,
      happenedAt: null,
      place: null,
      emotions: [],
      folder: { id: FOLDER_ID, name: 'Familia' },
      owner: { userId: USER_ID, displayName: 'Ana Ruiz', username: 'ana.ruiz', avatarPath: null },
      cover: null,
      mentions: [],
      counts: { photos: 0, videos: 0, audios: 0, comments: 0, likes: 0 },
      likes: {
        likedByMe: false,
        myReaction: null,
        reactionCounts: createEmptyReactionCounts(),
        preview: [],
      },
      contributions: [],
      storageBytes: 0,
      access: {
        viewMode: 'selected',
        uploadMode: 'selected',
        isPublic: true,
        inherited: null,
        direct: { comment: 0, contribute: 2 },
        peopleCount: 2,
        preview: [],
      },
      createdAt: '2026-12-01T00:00:00.000Z',
      updatedAt: '2026-12-01T00:00:00.000Z',
    })

    const detail = await service.create(USER_ID, ACCOUNT_ID, {
      folderId: FOLDER_ID,
      title: 'Privado',
      description: null,
      happenedAt: null,
      place: null,
      emotions: [],
      mentionPersonIds: [],
      privacy: {
        viewMode: 'selected',
        uploadMode: 'selected',
        viewGrants: [{ personId: personA }],
        uploadGrants: [{ personId: personA }, { tagId: tagB }],
        public: true,
      },
    })

    expect(repo.create).toHaveBeenCalledWith(
      expect.objectContaining({
        privacy: {
          viewMode: 'selected',
          uploadMode: 'selected',
          grants: [
            { personId: personA, level: 'contribute' },
            { tagId: tagB, level: 'contribute' },
          ],
          isPublic: true,
        },
      }),
    )
    expect(publish).toHaveBeenCalledTimes(2)
    expect(publish).toHaveBeenNthCalledWith(1, {
      type: 'memory_shared',
      userId: guestUserId,
      actorUserId: USER_ID,
      memoryId: MEMORY_ID,
    })
    expect(publish).toHaveBeenNthCalledWith(2, {
      type: 'memory_collaboration_invited',
      userId: collabUserId,
      actorUserId: USER_ID,
      memoryId: MEMORY_ID,
    })
    expect(detail.access).toEqual({
      viewMode: 'selected',
      uploadMode: 'selected',
      isPublic: true,
      inherited: null,
      direct: { comment: 0, contribute: 2 },
      peopleCount: 2,
      preview: [],
    })
  })

  it('publishes memory_shared and memory_collaboration_invited for all newly granted users on create', async () => {
    const repo = createRepoMock()
    const access = createAccessMock()
    const publish = vi.fn<NotificationsPublisher['publish']>().mockResolvedValue()
    const sharedUserA = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'
    const sharedUserB = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb'
    const collabUserA = 'cccccccc-cccc-4ccc-8ccc-cccccccccccc'
    const collabUserB = 'dddddddd-dddd-4ddd-8ddd-dddddddddddd'
    const personA = 'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee'
    const tagB = 'ffffffff-ffff-4fff-8fff-ffffffffffff'

    access.resolveMemory.mockResolvedValue({
      role: 'owner',
      accountId: ACCOUNT_ID,
      highestAccessibleFolderId: FOLDER_ID,
    })
    access.getFolderChainRootToLeaf.mockResolvedValue([
      { id: FOLDER_ID, name: 'Familia', parentId: null, inheritsAccess: true },
    ])
    repo.create.mockResolvedValueOnce({
      status: 'created',
      memoryId: MEMORY_ID,
      newlySharedUserIds: [sharedUserA, sharedUserB],
      newlyCollabUserIds: [collabUserA, collabUserB],
    })
    repo.findDetailById.mockResolvedValueOnce({
      id: MEMORY_ID,
      accountId: ACCOUNT_ID,
      title: 'Viaje en familia',
      description: null,
      happenedAt: null,
      place: null,
      emotions: [],
      folder: { id: FOLDER_ID, name: 'Familia' },
      owner: { userId: USER_ID, displayName: 'Ana Ruiz', username: 'ana.ruiz', avatarPath: null },
      cover: null,
      mentions: [],
      counts: { photos: 0, videos: 0, audios: 0, comments: 0, likes: 0 },
      likes: {
        likedByMe: false,
        myReaction: null,
        reactionCounts: createEmptyReactionCounts(),
        preview: [],
      },
      contributions: [],
      storageBytes: 0,
      access: null,
      createdAt: '2026-12-01T00:00:00.000Z',
      updatedAt: '2026-12-01T00:00:00.000Z',
    })

    const service = new MemoriesService(
      repo,
      access,
      createFakeStorage('memories').storage,
      createFakeStorage('avatars').storage,
      undefined,
      undefined,
      undefined,
      { publish },
    )

    await service.create(USER_ID, ACCOUNT_ID, {
      folderId: FOLDER_ID,
      title: 'Viaje en familia',
      description: null,
      happenedAt: null,
      place: null,
      emotions: [],
      mentionPersonIds: [],
      privacy: {
        viewMode: 'inherit',
        uploadMode: 'selected',
        viewGrants: [{ personId: personA }],
        uploadGrants: [{ tagId: tagB }],
        public: false,
      },
    })

    expect(publish.mock.calls).toEqual([
      [
        {
          type: 'memory_shared',
          userId: sharedUserA,
          actorUserId: USER_ID,
          memoryId: MEMORY_ID,
        },
      ],
      [
        {
          type: 'memory_shared',
          userId: sharedUserB,
          actorUserId: USER_ID,
          memoryId: MEMORY_ID,
        },
      ],
      [
        {
          type: 'memory_collaboration_invited',
          userId: collabUserA,
          actorUserId: USER_ID,
          memoryId: MEMORY_ID,
        },
      ],
      [
        {
          type: 'memory_collaboration_invited',
          userId: collabUserB,
          actorUserId: USER_ID,
          memoryId: MEMORY_ID,
        },
      ],
    ])
  })

  it('passes viewerUserId when non-owner lists memories in a shared folder', async () => {
    const repo = createRepoMock()
    const access = createAccessMock()
    access.resolveFolder.mockResolvedValue({
      role: 'comment',
      accountId: 'other-account',
      highestAccessibleFolderId: FOLDER_ID,
    })
    repo.listByAccount.mockResolvedValue({ items: [], nextCursor: null })
    const service = new MemoriesService(
      repo,
      access,
      createFakeStorage('memories').storage,
      createFakeStorage('avatars').storage,
    )

    await service.listInFolder(USER_ID, FOLDER_ID, { sort: 'recent', limit: 20 })

    expect(repo.listByAccount).toHaveBeenCalledWith(
      expect.objectContaining({
        viewerUserId: USER_ID,
        includeOwnerAccess: false,
      }),
    )
  })
})
