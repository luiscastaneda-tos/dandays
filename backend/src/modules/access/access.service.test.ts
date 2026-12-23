import { describe, expect, it } from 'vitest'
import type { ResolvedAccess } from '../../shared/access/access-policy'
import type { AccessResolver } from '../../shared/access/access-resolver'
import { AppError } from '../../shared/errors/app-error'
import type {
  NotificationEvent,
  NotificationsPublisher,
} from '../../shared/notifications/notifications-publisher'
import type { FileStorage, SignedUpload } from '../../shared/storage/file-storage'
import type { AccessRepository } from './access.repository'
import {
  AccessService,
  MAX_GRANTS_PER_RESOURCE,
  type MemoryGrantInput,
  type StoredFolderAccess,
  type StoredMemoryAccess,
  type UpdateAccessOutcome,
} from './access.service'

const OWNER_ID = '11111111-1111-4111-8111-111111111111'
const GUEST_ID = '22222222-2222-4222-8222-222222222222'
const COLLAB_ID = '33333333-3333-4333-8333-333333333333'
const FOLDER_ID = '44444444-4444-4444-8444-444444444444'
const MEMORY_ID = '55555555-5555-4555-8555-555555555555'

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
  role: 'owner' | 'comment' | null = 'owner'
  resolveFolder(): Promise<ResolvedAccess | null> {
    return Promise.resolve(
      this.role === null
        ? null
        : { role: this.role, accountId: 'acc-1', highestAccessibleFolderId: null },
    )
  }
  resolveMemory(): Promise<ResolvedAccess | null> {
    return Promise.resolve(
      this.role === null
        ? null
        : { role: this.role, accountId: 'acc-1', highestAccessibleFolderId: null },
    )
  }
  getFolderChainRootToLeaf(): Promise<readonly []> {
    return Promise.resolve([])
  }
  getInheritingSubtreeFolderIds(): Promise<readonly []> {
    return Promise.resolve([])
  }
}

class FakeNotifications implements NotificationsPublisher {
  readonly events: NotificationEvent[] = []
  publish(event: NotificationEvent): Promise<void> {
    this.events.push(event)
    return Promise.resolve()
  }
}

class FakeAccessRepository implements AccessRepository {
  folderData: StoredFolderAccess = {
    inheritsAccess: true,
    parent: null,
    direct: [],
    inherited: [],
  }
  memoryData: StoredMemoryAccess = {
    viewMode: 'inherit',
    uploadMode: 'only_me',
    public: { active: false, link: null },
    inherited: {
      fromFolder: { id: FOLDER_ID, name: 'Familia' },
      count: 0,
      preview: [],
    },
    viewGrants: [],
    uploadGrants: [],
    contactsCount: 2,
    effective: { viewers: 0, uploaders: 0 },
  }
  lastMemoryGrants: readonly MemoryGrantInput[] = []
  getFolderAccess(): Promise<StoredFolderAccess | null> {
    return Promise.resolve(this.folderData)
  }
  replaceFolderAccess(): Promise<UpdateAccessOutcome<StoredFolderAccess>> {
    return Promise.resolve({
      status: 'updated',
      data: this.folderData,
      newlySharedUserIds: [GUEST_ID],
      newlyCollabUserIds: [],
    })
  }
  getMemoryAccess(): Promise<StoredMemoryAccess | null> {
    return Promise.resolve(this.memoryData)
  }
  replaceMemoryAccess(input: {
    readonly grants: readonly MemoryGrantInput[]
  }): Promise<UpdateAccessOutcome<StoredMemoryAccess>> {
    this.lastMemoryGrants = input.grants
    return Promise.resolve({
      status: 'updated',
      data: this.memoryData,
      newlySharedUserIds: [GUEST_ID],
      newlyCollabUserIds: [COLLAB_ID],
    })
  }
}

describe('AccessService', () => {
  it('publishes folder_shared, memory_shared, and memory_collaboration_invited for newly granted users', async () => {
    const notifications = new FakeNotifications()
    const service = new AccessService(
      new FakeAccessRepository(),
      new FakeAccessResolver(),
      new FakeStorage(),
      notifications,
    )

    await service.updateFolderAccess(OWNER_ID, FOLDER_ID, { inheritsAccess: true, grants: [] })
    await service.updateMemoryAccess(OWNER_ID, MEMORY_ID, {
      viewMode: 'selected',
      uploadMode: 'selected',
      viewGrants: [],
      uploadGrants: [],
      public: false,
    })

    expect(notifications.events).toEqual([
      {
        type: 'folder_shared',
        userId: GUEST_ID,
        actorUserId: OWNER_ID,
        folderId: FOLDER_ID,
      },
      {
        type: 'memory_shared',
        userId: GUEST_ID,
        actorUserId: OWNER_ID,
        memoryId: MEMORY_ID,
      },
      {
        type: 'memory_collaboration_invited',
        userId: COLLAB_ID,
        actorUserId: OWNER_ID,
        memoryId: MEMORY_ID,
      },
    ])
  })

  it('hydrates public link url and inherited preview avatars on getMemoryAccess', async () => {
    const repo = new FakeAccessRepository()
    repo.memoryData = {
      viewMode: 'contacts',
      uploadMode: 'selected',
      public: {
        active: true,
        link: {
          id: '66666666-6666-4666-8666-666666666666',
          token: 'abc123tokenValueHere99',
          accessMode: 'view_only',
          createdAt: '2026-12-01T00:00:00.000Z',
        },
      },
      inherited: {
        fromFolder: { id: FOLDER_ID, name: 'Familia' },
        count: 1,
        preview: [
          {
            type: 'person',
            id: '77777777-7777-4777-8777-777777777777',
            displayName: 'Mamá',
            avatarPath: 'persons/mama.jpg',
            linked: true,
          },
        ],
      },
      viewGrants: [],
      uploadGrants: [
        {
          target: {
            type: 'tag',
            id: '88888888-8888-4888-8888-888888888888',
            name: 'Primos',
            personCount: 3,
            linkedCount: 2,
          },
        },
      ],
      contactsCount: 5,
      effective: { viewers: 5, uploaders: 2 },
    }
    const service = new AccessService(
      repo,
      new FakeAccessResolver(),
      new FakeStorage(),
      new FakeNotifications(),
      'https://dandays.app/',
    )

    const result = await service.getMemoryAccess(OWNER_ID, MEMORY_ID)

    expect(result.public.link?.url).toBe('https://dandays.app/r/abc123tokenValueHere99')
    expect(result.inherited.preview[0]?.avatarUrl).toBe('https://s.test/persons/mama.jpg')
    expect(result.uploadGrants).toHaveLength(1)
  })

  it('rejects uploadMode=contacts when viewMode is not contacts and deduplicates grants keeping contribute', async () => {
    const repo = new FakeAccessRepository()
    const service = new AccessService(
      repo,
      new FakeAccessResolver(),
      new FakeStorage(),
      new FakeNotifications(),
    )

    await expect(
      service.updateMemoryAccess(OWNER_ID, MEMORY_ID, {
        viewMode: 'only_me',
        uploadMode: 'contacts',
        viewGrants: [],
        uploadGrants: [],
        public: false,
      }),
    ).rejects.toMatchObject({
      code: 'VALIDATION_ERROR',
      details: {
        fields: [
          {
            field: 'body.viewMode',
            message: 'When all contacts can upload, viewMode must be contacts.',
          },
        ],
      },
    })

    const tooMany = Array.from({ length: MAX_GRANTS_PER_RESOURCE + 1 }, (_, index) => ({
      personId: `00000000-0000-4000-8000-${String(index).padStart(12, '0')}`,
    }))
    await expect(
      service.updateMemoryAccess(OWNER_ID, MEMORY_ID, {
        viewMode: 'selected',
        uploadMode: 'only_me',
        viewGrants: tooMany,
        uploadGrants: [],
        public: false,
      }),
    ).rejects.toMatchObject({ code: 'VALIDATION_ERROR' })

    const personA = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'
    const tagB = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb'
    await service.updateMemoryAccess(OWNER_ID, MEMORY_ID, {
      viewMode: 'selected',
      uploadMode: 'selected',
      viewGrants: [{ personId: personA }, { tagId: tagB }],
      uploadGrants: [{ personId: personA }, { tagId: tagB }],
      public: false,
    })

    expect(repo.lastMemoryGrants).toEqual([
      { personId: personA, level: 'contribute' },
      { tagId: tagB, level: 'contribute' },
    ])
  })

  it('rejects non-owners with FORBIDDEN', async () => {
    const resolver = new FakeAccessResolver()
    resolver.role = 'comment'
    const service = new AccessService(
      new FakeAccessRepository(),
      resolver,
      new FakeStorage(),
      new FakeNotifications(),
    )

    const error: unknown = await service
      .getFolderAccess(GUEST_ID, FOLDER_ID)
      .catch((reason: unknown) => reason)

    expect(error).toBeInstanceOf(AppError)
    expect((error as AppError).code).toBe('FORBIDDEN')
  })
})
