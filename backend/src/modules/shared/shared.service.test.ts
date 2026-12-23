import { describe, expect, it } from 'vitest'
import { AppError } from '../../shared/errors/app-error'
import type { FileStorage, SignedUpload } from '../../shared/storage/file-storage'
import type { SharedRepository } from './shared.repository'
import {
  SharedService,
  type StoredSharedByOwnerResult,
  type StoredSharedGroupsResult,
} from './shared.service'

const VIEWER_ID = '11111111-1111-4111-8111-111111111111'
const ACCOUNT_ID = '22222222-2222-4222-8222-222222222222'
const OWNER_ID = '33333333-3333-4333-8333-333333333333'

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

class FakeSharedRepository implements SharedRepository {
  groupsResult: StoredSharedGroupsResult = {
    groups: [
      {
        owner: {
          userId: OWNER_ID,
          displayName: 'Diego Martínez',
          username: 'diegomtz',
          avatarPath: 'users/diego/a.png',
          myLabel: 'Hermano',
        },
        folderCount: 1,
        memoryCount: 0,
        items: [
          {
            id: 'f:1',
            type: 'folder',
            folder: {
              id: '44444444-4444-4444-8444-444444444444',
              name: 'Familia',
              memoryCount: 5,
              folderCount: 1,
              cover: {
                mediaId: '55555555-5555-4555-8555-555555555555',
                storageKey: 'accounts/o/memories/m/1.jpg',
                isAuto: true,
              },
            },
            myLevel: 'comment',
          },
        ],
      },
    ],
    nextCursor: null,
  }
  byOwnerResult: StoredSharedByOwnerResult | null = null

  listGroups(): Promise<StoredSharedGroupsResult> {
    return Promise.resolve(this.groupsResult)
  }

  listByOwner(): Promise<StoredSharedByOwnerResult | null> {
    return Promise.resolve(this.byOwnerResult)
  }
}

describe('SharedService', () => {
  it('hydrates owner avatars and cover URLs across shared groups', async () => {
    const service = new SharedService(
      new FakeSharedRepository(),
      new FakeStorage(),
      new FakeStorage(),
    )

    const result = await service.listGroups(VIEWER_ID, ACCOUNT_ID, { limit: 10 })

    expect(result.groups[0]?.owner.avatarUrl).toBe('https://s.test/users/diego/a.png')
    const firstItem = result.groups[0]?.items[0]
    expect(firstItem?.type).toBe('folder')
    if (firstItem?.type === 'folder') {
      expect(firstItem.folder.cover?.url).toBe('https://s.test/accounts/o/memories/m/1.jpg')
    }
  })

  it('throws NOT_FOUND when an owner has nothing shared with the viewer', async () => {
    const service = new SharedService(
      new FakeSharedRepository(),
      new FakeStorage(),
      new FakeStorage(),
    )

    const error: unknown = await service
      .listByOwner(VIEWER_ID, ACCOUNT_ID, OWNER_ID, { limit: 20 })
      .catch((reason: unknown) => reason)

    expect(error).toBeInstanceOf(AppError)
    expect((error as AppError).code).toBe('NOT_FOUND')
  })

  it('hydrates memory items shared via contacts with contribute or comment levels', async () => {
    const repo = new FakeSharedRepository()
    repo.byOwnerResult = {
      owner: {
        userId: OWNER_ID,
        displayName: 'Diego Martínez',
        username: 'diegomtz',
        avatarPath: null,
        myLabel: 'Hermano',
      },
      folderCount: 0,
      memoryCount: 1,
      items: [
        {
          id: 'm:1',
          type: 'memory',
          memory: {
            id: '66666666-6666-4666-8666-666666666666',
            title: 'Recuerdo de contactos',
            description: 'Foto familiar',
            happenedAt: null,
            place: null,
            folder: { id: '44444444-4444-4444-8444-444444444444', path: null },
            cover: { mediaId: null, storageKey: 'accounts/o/covers/c.jpg', isAuto: false },
            counts: { photos: 1, videos: 0, audios: 0, comments: 0, likes: 0 },
            createdAt: '2026-12-10T00:00:00.000Z',
          },
          myLevel: 'contribute',
        },
      ],
      nextCursor: null,
    }
    const service = new SharedService(repo, new FakeStorage(), new FakeStorage())

    const result = await service.listByOwner(VIEWER_ID, ACCOUNT_ID, OWNER_ID, { limit: 20 })

    expect(result.items[0]).toMatchObject({
      type: 'memory',
      myLevel: 'contribute',
      memory: {
        title: 'Recuerdo de contactos',
        happenedAtIsEstimated: true,
        cover: { url: 'https://s.test/accounts/o/covers/c.jpg' },
      },
    })
  })
})
