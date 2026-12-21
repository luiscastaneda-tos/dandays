import { describe, expect, it, vi } from 'vitest'
import type { AccessResolver } from '../../shared/access/access-resolver'
import type { FileStorage, SignedUpload } from '../../shared/storage/file-storage'
import type { MemoriesRepository } from './memories.repository'
import { MemoriesService } from './memories.service'

const USER_ID = '11111111-1111-4111-8111-111111111111'
const ACCOUNT_ID = '22222222-2222-4222-8222-222222222222'
const FOLDER_ID = '33333333-3333-4333-8333-333333333333'
const MEMORY_ID = '44444444-4444-4444-8444-444444444444'
const MEDIA_ID = '55555555-5555-4555-8555-555555555555'

function createFakeStorage(prefix: string) {
  const deleted: string[] = []
  const storage: FileStorage = {
    createSignedUploadUrl: (path: string): Promise<SignedUpload> =>
      Promise.resolve({ path, uploadUrl: `https://${prefix}.test/up/${path}`, token: 't' }),
    createSignedReadUrl: (path: string): Promise<string | null> =>
      Promise.resolve(`https://${prefix}.test/${path}`),
    createSignedReadUrls: (paths: readonly string[]): Promise<ReadonlyMap<string, string>> =>
      Promise.resolve(new Map(paths.map((p) => [p, `https://${prefix}.test/${p}`]))),
    stat: () => Promise.resolve(null),
    delete: (path: string) => {
      deleted.push(path)
      return Promise.resolve()
    },
  }
  return { storage, deleted }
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
        emotion: null,
        mentionPersonIds: [],
      }),
    ).rejects.toMatchObject({ code: 'VALIDATION_ERROR' })
    expect(repo.create).not.toHaveBeenCalled()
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
      emotion: 'happy',
      folder: { id: FOLDER_ID, name: 'Privada' },
      owner: { userId: 'owner-1', displayName: 'Ana Ruiz', username: 'ana.ruiz', avatarPath: null },
      cover: null,
      mentions: [{ personId: 'p-1', displayName: 'Mamá', avatarPath: null }],
      counts: { photos: 1, videos: 0, audios: 0, comments: 0, likes: 0 },
      likes: { likedByMe: false, preview: [] },
      contributions: [],
      storageBytes: 4096,
      access: {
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

    expect(detail.mentions).toBeNull()
    expect(detail.storageBytes).toBeNull()
    expect(detail.access).toBeNull()
    expect(detail.breadcrumbs).toEqual([])
    expect(detail.folder).toEqual({ id: FOLDER_ID, name: null })
    expect(detail.viewer.canUpload).toBe(true)
    expect(detail.viewer.canEdit).toBe(false)
    expect(detail.viewer.canDeleteMedia).toBe(false)
  })

  it('deletes storage objects after removing a memory and handles INVALID_COVER', async () => {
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
    await expect(service.setCover(USER_ID, ACCOUNT_ID, MEMORY_ID, MEDIA_ID)).rejects.toMatchObject({
      code: 'INVALID_COVER',
    })

    repo.remove.mockResolvedValueOnce({
      status: 'deleted',
      storageKeys: ['accounts/a/memories/m/1.jpg', 'accounts/a/memories/m/2.mp4'],
    })
    await service.remove(USER_ID, ACCOUNT_ID, MEMORY_ID)
    expect(memories.deleted).toEqual(['accounts/a/memories/m/1.jpg', 'accounts/a/memories/m/2.mp4'])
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
})
