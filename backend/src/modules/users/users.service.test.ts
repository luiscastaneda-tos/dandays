import { describe, expect, it, vi } from 'vitest'
import { AVATAR_READ_URL_TTL_SECONDS } from '../../shared/storage/avatar'
import type { FileStorage } from '../../shared/storage/file-storage'
import type { UsersRepository } from './users.repository'
import { normalizeUserSearchQuery, UsersService } from './users.service'

function createFakeStorage(): FileStorage {
  return {
    createSignedUploadUrl: vi.fn(),
    createSignedReadUrl: vi.fn(),
    createSignedReadUrls: vi.fn((paths: readonly string[], ttl: number) =>
      Promise.resolve(
        new Map(
          paths.map((path) => [path, `https://storage.test/read/${path}?ttl=${String(ttl)}`]),
        ),
      ),
    ),
    stat: vi.fn(),
    delete: vi.fn(),
  }
}

describe('UsersService', () => {
  it('strips spaces and leading @ signs when normalizing queries', () => {
    expect(normalizeUserSearchQuery('  @@Ana.Ruiz  ')).toBe('Ana.Ruiz')
  })

  it('searches username prefix only for 2-character queries without matching displayName', async () => {
    const searchByCriteria = vi.fn().mockResolvedValue([])
    const repository: UsersRepository = { searchByCriteria }
    const storage = createFakeStorage()
    const service = new UsersService(repository, storage)

    await service.search('caller-1', 'account-1', ' @An ', 10)

    expect(searchByCriteria).toHaveBeenCalledWith({
      excludeUserId: 'caller-1',
      accountId: 'account-1',
      usernamePrefix: 'an',
      displayNameQuery: null,
      limit: 10,
    })
  })

  it('searches username prefix and displayName from 3 characters and batch-signs avatars', async () => {
    const searchByCriteria = vi.fn().mockResolvedValue([
      {
        id: 'user-ana',
        username: 'ana.ruiz',
        displayName: 'Ana Ruiz',
        avatarPath: 'users/user-ana/pic.webp',
        personId: 'person-ana',
        relationStatus: 'linked',
        linkRequestId: null,
        acceptsRequests: true,
      },
      {
        id: 'user-luis',
        username: 'luis.ana',
        displayName: 'Luis Ana',
        avatarPath: null,
        personId: null,
        relationStatus: 'incoming_pending',
        linkRequestId: 'req-1',
        acceptsRequests: false,
      },
    ])
    const repository: UsersRepository = { searchByCriteria }
    const storage = createFakeStorage()
    const service = new UsersService(repository, storage)

    const results = await service.search('caller-1', 'account-1', '  @Ana  ', 10)

    expect(searchByCriteria).toHaveBeenCalledWith({
      excludeUserId: 'caller-1',
      accountId: 'account-1',
      usernamePrefix: 'ana',
      displayNameQuery: 'Ana',
      limit: 10,
    })
    expect(results).toEqual([
      {
        id: 'user-ana',
        username: 'ana.ruiz',
        displayName: 'Ana Ruiz',
        avatarUrl: `https://storage.test/read/users/user-ana/pic.webp?ttl=${String(AVATAR_READ_URL_TTL_SECONDS)}`,
        personId: 'person-ana',
        relationStatus: 'linked',
        linkRequestId: null,
        acceptsRequests: true,
      },
      {
        id: 'user-luis',
        username: 'luis.ana',
        displayName: 'Luis Ana',
        avatarUrl: null,
        personId: null,
        relationStatus: 'incoming_pending',
        linkRequestId: 'req-1',
        acceptsRequests: false,
      },
    ])
  })
})
