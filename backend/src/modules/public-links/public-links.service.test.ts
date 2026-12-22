import { describe, expect, it, vi } from 'vitest'
import type { AccessResolver } from '../../shared/access/access-resolver'
import { AppError } from '../../shared/errors/app-error'
import type { FileStorage } from '../../shared/storage/file-storage'
import { PUBLIC_MEDIA_READ_URL_TTL_SECONDS } from '../../shared/storage/media-rules'
import type { PublicLinksRepository } from './public-links.repository'
import { PublicLinksService } from './public-links.service'

const USER_ID = '11111111-1111-4111-8111-111111111111'
const MEMORY_ID = '22222222-2222-4222-8222-222222222222'
const LINK_ID = '33333333-3333-4333-8333-333333333333'
const MEDIA_PHOTO_ID = '44444444-4444-4444-8444-444444444444'
const MEDIA_AUDIO_ID = '55555555-5555-4555-8555-555555555555'
const VALID_TOKEN = 'k7Qm2xPa9RfT4wLb8nZc3v'
const SECOND_TOKEN = 'm9Rp4zQc2TgW6yNd0pXe5b'

function createRepoMock() {
  return {
    findActiveByMemoryId: vi.fn<PublicLinksRepository['findActiveByMemoryId']>(),
    upsertActive: vi.fn<PublicLinksRepository['upsertActive']>(),
    rotateActive: vi.fn<PublicLinksRepository['rotateActive']>(),
    revokeActive: vi.fn<PublicLinksRepository['revokeActive']>(),
    findPublicMemoryByToken: vi.fn<PublicLinksRepository['findPublicMemoryByToken']>(),
  }
}

function createAccessMock(role: 'owner' | 'comment' | 'contribute' | null) {
  return {
    resolveFolder: vi.fn(),
    resolveMemory: vi.fn().mockResolvedValue(role === null ? null : { role, accountId: 'acc-1' }),
  } as unknown as AccessResolver
}

function createStorageMock(urls: Record<string, string> = {}) {
  const createSignedReadUrls = vi.fn().mockResolvedValue(new Map(Object.entries(urls)))
  const storage = {
    createSignedUploadUrl: vi.fn(),
    createSignedReadUrl: vi.fn(),
    createSignedReadUrls,
    delete: vi.fn(),
    deleteMany: vi.fn(),
    getObjectMetadata: vi.fn(),
  } as unknown as FileStorage
  return { storage, createSignedReadUrls }
}

describe('PublicLinksService', () => {
  it('allows only owners to manage public links and rejects guests or non-members', async () => {
    const repo = createRepoMock()
    const { storage } = createStorageMock()

    const noAccessService = new PublicLinksService(
      repo,
      createAccessMock(null),
      storage,
      'https://dandays.app',
    )
    await expect(noAccessService.getForMemory(USER_ID, MEMORY_ID)).rejects.toMatchObject({
      code: 'NOT_FOUND',
    })

    const guestService = new PublicLinksService(
      repo,
      createAccessMock('contribute'),
      storage,
      'https://dandays.app',
    )
    await expect(
      guestService.upsertForMemory(USER_ID, MEMORY_ID, 'view_only'),
    ).rejects.toMatchObject({
      code: 'FORBIDDEN',
    })
    await expect(guestService.rotateForMemory(USER_ID, MEMORY_ID)).rejects.toMatchObject({
      code: 'FORBIDDEN',
    })
    await expect(guestService.revokeForMemory(USER_ID, MEMORY_ID)).rejects.toMatchObject({
      code: 'FORBIDDEN',
    })
  })

  it('rejects contribute mode with 422 PUBLIC_LINK_MODE_UNAVAILABLE', async () => {
    const repo = createRepoMock()
    const service = new PublicLinksService(
      repo,
      createAccessMock('owner'),
      createStorageMock().storage,
      'https://dandays.app',
    )

    await expect(service.upsertForMemory(USER_ID, MEMORY_ID, 'contribute')).rejects.toMatchObject({
      code: 'PUBLIC_LINK_MODE_UNAVAILABLE',
    })
    expect(repo.upsertActive).not.toHaveBeenCalled()
  })

  it('activates, rotates, and revokes links building URLs from appUrl', async () => {
    const repo = createRepoMock()
    const tokens = [VALID_TOKEN, SECOND_TOKEN]
    const service = new PublicLinksService(
      repo,
      createAccessMock('owner'),
      createStorageMock().storage,
      'https://dandays.app/',
      () => tokens.shift() ?? VALID_TOKEN,
    )

    repo.upsertActive.mockResolvedValueOnce({
      id: LINK_ID,
      token: VALID_TOKEN,
      accessMode: 'view_only',
      createdAt: '2026-12-21T15:00:00.000Z',
    })

    const created = await service.upsertForMemory(USER_ID, MEMORY_ID, 'view_only')
    expect(created.link).toEqual({
      id: LINK_ID,
      token: VALID_TOKEN,
      url: `https://dandays.app/r/${VALID_TOKEN}`,
      accessMode: 'view_only',
      createdAt: '2026-12-21T15:00:00.000Z',
    })

    repo.rotateActive.mockResolvedValueOnce({
      id: LINK_ID,
      token: SECOND_TOKEN,
      accessMode: 'view_only',
      createdAt: '2026-12-21T15:05:00.000Z',
    })
    const rotated = await service.rotateForMemory(USER_ID, MEMORY_ID)
    expect(rotated.link?.token).toBe(SECOND_TOKEN)
    expect(rotated.link?.url).toBe(`https://dandays.app/r/${SECOND_TOKEN}`)

    repo.revokeActive.mockResolvedValueOnce(undefined)
    await service.revokeForMemory(USER_ID, MEMORY_ID)
    expect(repo.revokeActive).toHaveBeenCalledWith(MEMORY_ID)
  })

  it('rejects malformed tokens without querying the database and returns 404 for missing/revoked tokens', async () => {
    const repo = createRepoMock()
    const service = new PublicLinksService(
      repo,
      createAccessMock('owner'),
      createStorageMock().storage,
      'https://dandays.app',
    )

    await expect(service.getPublicMemory({ token: 'bad-token', limit: 24 })).rejects.toBeInstanceOf(
      AppError,
    )
    expect(repo.findPublicMemoryByToken).not.toHaveBeenCalled()

    repo.findPublicMemoryByToken.mockResolvedValueOnce(null)
    await expect(service.getPublicMemory({ token: VALID_TOKEN, limit: 24 })).rejects.toMatchObject({
      code: 'NOT_FOUND',
    })
  })

  it('returns public memory details and signed URLs for photos, videos, and audios using short TTL', async () => {
    const repo = createRepoMock()
    const { storage, createSignedReadUrls } = createStorageMock({
      'accounts/a/memories/m/photo.jpg': 'https://cdn.example.com/photo.jpg?token=1',
      'accounts/a/memories/m/audio.mp3': 'https://cdn.example.com/audio.mp3?token=2',
    })
    const service = new PublicLinksService(
      repo,
      createAccessMock('owner'),
      storage,
      'https://dandays.app',
    )

    repo.findPublicMemoryByToken.mockResolvedValueOnce({
      memory: {
        title: 'Los 60 de mamá',
        happenedAt: '2025-12-14',
        place: 'Toluca',
        emotions: ['alegria', 'gratitud'],
        description: 'Gran día',
        sharedByDisplayName: 'Ana Ruiz',
      },
      media: {
        items: [
          { id: MEDIA_PHOTO_ID, kind: 'photo', storageKey: 'accounts/a/memories/m/photo.jpg' },
          { id: MEDIA_AUDIO_ID, kind: 'audio', storageKey: 'accounts/a/memories/m/audio.mp3' },
          {
            id: '66666666-6666-4666-8666-666666666666',
            kind: 'photo',
            storageKey: 'accounts/a/memories/m/broken.jpg',
          },
        ],
        total: 3,
        nextCursor: null,
      },
    })

    const result = await service.getPublicMemory({ token: VALID_TOKEN, limit: 24 })
    expect(createSignedReadUrls).toHaveBeenCalledWith(
      [
        'accounts/a/memories/m/photo.jpg',
        'accounts/a/memories/m/audio.mp3',
        'accounts/a/memories/m/broken.jpg',
      ],
      PUBLIC_MEDIA_READ_URL_TTL_SECONDS,
    )
    expect(result.memory).toEqual({
      title: 'Los 60 de mamá',
      happenedAt: '2025-12-14',
      place: 'Toluca',
      emotions: ['alegria', 'gratitud'],
      description: 'Gran día',
      sharedBy: { displayName: 'Ana Ruiz' },
    })
    expect(result.media.items).toHaveLength(2)
    expect(result.media.items[0]?.kind).toBe('photo')
    expect(result.media.items[1]?.kind).toBe('audio')
  })
})
