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
    parent: { id: FOLDER_ID, name: 'Familia' },
    direct: [],
    inherited: [],
  }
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
  replaceMemoryAccess(): Promise<UpdateAccessOutcome<StoredMemoryAccess>> {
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
    await service.updateMemoryAccess(OWNER_ID, MEMORY_ID, { grants: [] })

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
