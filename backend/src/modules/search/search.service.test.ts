import { describe, expect, it, vi } from 'vitest'
import type { ViewerIdentityResolver } from '../../shared/persons/viewer-identity-resolver'
import type { FileStorage } from '../../shared/storage/file-storage'
import type { SearchRepository } from './search.repository'
import { SearchService } from './search.service'

const VIEWER_ID = '11111111-1111-4111-8111-111111111111'
const VIEWER_ACCOUNT = '22222222-2222-4222-8222-222222222222'
const OTHER_USER_ID = '33333333-3333-4333-8333-333333333333'
const FOLDER_ID = '44444444-4444-4444-8444-444444444444'
const MEMORY_ID = '55555555-5555-4555-8555-555555555555'
const MEDIA_ID = '66666666-6666-4666-8666-666666666666'

function createFakeStorage(): FileStorage {
  return {
    createSignedUploadUrl: (path) => Promise.resolve({ path, uploadUrl: `u/${path}`, token: 't' }),
    createSignedReadUrl: (path) => Promise.resolve(`https://cdn.test/${path}`),
    createSignedReadUrls: (paths) =>
      Promise.resolve(new Map(paths.map((path) => [path, `https://cdn.test/${path}`]))),
    stat: () => Promise.resolve(null),
    delete: () => Promise.resolve(),
  }
}

describe('SearchService', () => {
  it('signs covers and avatars in batch and applies viewer identity overrides to shared owners', async () => {
    const repo: SearchRepository = {
      search: vi.fn().mockResolvedValue({
        folders: {
          items: [
            {
              id: FOLDER_ID,
              name: 'Recetas de la abuela',
              parent: null,
              memoryCount: 5,
              folderCount: 0,
              cover: { mediaId: MEDIA_ID, storageKey: 'mem/cover.jpg', isAuto: true },
              isMine: false,
              owner: {
                userId: OTHER_USER_ID,
                displayName: 'Diego Martínez',
                username: 'diego',
                avatarPath: 'users/diego/a.jpg',
                myLabel: 'Hermano',
              },
              access: null,
            },
          ],
          hasMore: false,
        },
        memories: {
          items: [
            {
              card: {
                id: MEMORY_ID,
                title: 'Los 60 de mamá',
                description: 'Celebramos todos juntos en el jardín',
                happenedAt: '2025-12-14',
                place: 'Casa de la abuela',
                folder: { id: FOLDER_ID, path: 'Familia › Cumpleaños' },
                cover: { mediaId: MEDIA_ID, storageKey: 'mem/cover.jpg', isAuto: false },
                counts: { photos: 3, videos: 0, audios: 0, comments: 1, likes: 2 },
                access: {
                  mode: 'inherited',
                  peopleCount: 1,
                  preview: [{ displayName: 'Diego', avatarPath: 'persons/d.jpg' }],
                },
                createdAt: '2025-12-15T00:00:00.000Z',
              },
              isMine: true,
              owner: null,
              match: { field: 'place', text: 'Casa de la abuela' },
            },
          ],
          nextCursor: null,
        },
        otherScopeHasResults: false,
      }),
    }
    const identityResolver: ViewerIdentityResolver = {
      findOverridesByAccount: vi
        .fn()
        .mockResolvedValue(
          new Map([
            [
              OTHER_USER_ID,
              { nickname: 'Dieguito', fullName: null, avatarPath: 'persons/my-diego.jpg' },
            ],
          ]),
        ),
      findOverridesByUser: vi.fn().mockResolvedValue(new Map()),
    }
    const service = new SearchService(
      repo,
      createFakeStorage(),
      createFakeStorage(),
      identityResolver,
    )

    const result = await service.search(VIEWER_ID, VIEWER_ACCOUNT, {
      query: '  abuela ',
      scope: 'all',
      limit: 20,
    })

    expect(result.query).toBe('abuela')
    expect(result.folders.items[0]?.owner).toEqual({
      userId: OTHER_USER_ID,
      displayName: 'Dieguito',
      username: 'diego',
      avatarUrl: 'https://cdn.test/persons/my-diego.jpg',
      myLabel: 'Hermano',
    })
    expect(result.folders.items[0]?.cover?.url).toBe('https://cdn.test/mem/cover.jpg')
    expect(result.memories.items[0]?.card.access?.preview[0]?.avatarUrl).toBe(
      'https://cdn.test/persons/d.jpg',
    )
    expect(result.memories.items[0]?.match).toEqual({
      field: 'place',
      text: 'Casa de la abuela',
    })
  })

  it('forwards otherScopeHasResults when the active filter has no matches', async () => {
    const repo: SearchRepository = {
      search: vi.fn().mockResolvedValue({
        folders: { items: [], hasMore: false },
        memories: { items: [], nextCursor: null },
        otherScopeHasResults: true,
      }),
    }
    const service = new SearchService(repo, createFakeStorage(), createFakeStorage())

    const result = await service.search(VIEWER_ID, VIEWER_ACCOUNT, {
      query: 'abuela',
      scope: 'shared',
      limit: 20,
    })

    expect(result.otherScopeHasResults).toBe(true)
    expect(result.folders.items).toEqual([])
    expect(result.memories.items).toEqual([])
  })

  it('hydrates shared memories visible via contacts with viewer owner override', async () => {
    const repo: SearchRepository = {
      search: vi.fn().mockResolvedValue({
        folders: { items: [], hasMore: false },
        memories: {
          items: [
            {
              card: {
                id: MEMORY_ID,
                title: 'Viaje de contactos',
                description: null,
                happenedAt: null,
                place: null,
                folder: { id: FOLDER_ID, path: null },
                cover: null,
                counts: { photos: 0, videos: 0, audios: 0, comments: 0, likes: 0 },
                access: null,
                createdAt: '2025-12-15T00:00:00.000Z',
              },
              isMine: false,
              owner: {
                userId: OTHER_USER_ID,
                displayName: 'Diego Martínez',
                username: 'diego',
                avatarPath: 'users/diego/a.jpg',
                myLabel: 'Hermano',
              },
              match: null,
            },
          ],
          nextCursor: null,
        },
        otherScopeHasResults: false,
      }),
    }
    const service = new SearchService(repo, createFakeStorage(), createFakeStorage())

    const result = await service.search(VIEWER_ID, VIEWER_ACCOUNT, {
      query: 'viaje',
      scope: 'shared',
      limit: 20,
    })

    expect(result.memories.items[0]?.isMine).toBe(false)
    expect(result.memories.items[0]?.card.access).toBeNull()
    expect(result.memories.items[0]?.owner?.avatarUrl).toBe('https://cdn.test/users/diego/a.jpg')
  })
})
