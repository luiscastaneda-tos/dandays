import { describe, expect, it, vi } from 'vitest'
import type { AccessResolver } from '../../shared/access/access-resolver'
import { AppError } from '../../shared/errors/app-error'
import type { ViewerIdentityResolver } from '../../shared/persons/viewer-identity-resolver'
import type { FileStorage, SignedUpload } from '../../shared/storage/file-storage'
import type { FoldersRepository } from './folders.repository'
import { FoldersService } from './folders.service'

const USER_ID = '11111111-1111-4111-8111-111111111111'
const ACCOUNT_ID = '22222222-2222-4222-8222-222222222222'
const FOLDER_ID = '33333333-3333-4333-8333-333333333333'
const MEDIA_ID = '44444444-4444-4444-8444-444444444444'

function createFakeStorage(prefix: string): FileStorage {
  return {
    createSignedUploadUrl: (path: string): Promise<SignedUpload> =>
      Promise.resolve({ path, uploadUrl: `https://${prefix}.test/up/${path}`, token: 't' }),
    createSignedReadUrl: (path: string): Promise<string | null> =>
      Promise.resolve(`https://${prefix}.test/${path}`),
    createSignedReadUrls: (paths: readonly string[]): Promise<ReadonlyMap<string, string>> =>
      Promise.resolve(new Map(paths.map((p) => [p, `https://${prefix}.test/${p}`]))),
    stat: () => Promise.resolve(null),
    delete: () => Promise.resolve(),
  }
}

function createRepoMock(): {
  [K in keyof FoldersRepository]: ReturnType<typeof vi.fn<FoldersRepository[K]>>
} {
  return {
    listChildren: vi.fn(),
    findById: vi.fn(),
    findAccountOwner: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
    remove: vi.fn(),
    setCover: vi.fn(),
    listCoverOptions: vi.fn(),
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

describe('FoldersService', () => {
  it('returns NOT_FOUND when caller has no access to a folder, and FORBIDDEN when guest tries to mutate', async () => {
    const repo = createRepoMock()
    const access = createAccessMock()
    access.resolveFolder.mockResolvedValueOnce(null)
    const service = new FoldersService(
      repo,
      access,
      createFakeStorage('memories'),
      createFakeStorage('avatars'),
    )

    await expect(service.getById(USER_ID, ACCOUNT_ID, FOLDER_ID)).rejects.toMatchObject({
      code: 'NOT_FOUND',
      status: 404,
    })

    access.resolveFolder.mockResolvedValueOnce({
      role: 'comment',
      accountId: 'other-account',
      highestAccessibleFolderId: FOLDER_ID,
    })
    await expect(service.setCover(USER_ID, ACCOUNT_ID, FOLDER_ID, MEDIA_ID)).rejects.toMatchObject({
      code: 'FORBIDDEN',
      status: 403,
    })
  })

  it('trims guest breadcrumbs to highestAccessibleFolderId and includes owner summary', async () => {
    const repo = createRepoMock()
    const access = createAccessMock()
    access.resolveFolder.mockResolvedValue({
      role: 'comment',
      accountId: 'other-account',
      highestAccessibleFolderId: 'f-mid',
    })
    access.getFolderChainRootToLeaf.mockResolvedValue([
      { id: 'f-root', name: 'Privada', parentId: null, inheritsAccess: true },
      { id: 'f-mid', name: 'Familia', parentId: 'f-root', inheritsAccess: true },
      { id: FOLDER_ID, name: 'Navidades', parentId: 'f-mid', inheritsAccess: true },
    ])
    repo.findAccountOwner.mockResolvedValue({ userId: 'owner-1', displayName: 'Diego Martínez' })
    repo.findById.mockResolvedValue({
      id: FOLDER_ID,
      name: 'Navidades',
      parentId: 'f-mid',
      memoryCount: 4,
      folderCount: 0,
      cover: { mediaId: MEDIA_ID, storageKey: 'accounts/a/m/1.jpg', isAuto: true },
      access: null,
      createdAt: '2026-12-01T00:00:00.000Z',
      updatedAt: '2026-12-01T00:00:00.000Z',
    })
    const identityResolver: ViewerIdentityResolver = {
      findOverridesByAccount: vi
        .fn()
        .mockResolvedValue(new Map([['owner-1', { nickname: 'Dieguito', avatarPath: null }]])),
      findOverridesByUser: vi.fn().mockResolvedValue(new Map()),
    }
    const service = new FoldersService(
      repo,
      access,
      createFakeStorage('memories'),
      createFakeStorage('avatars'),
      identityResolver,
    )

    const detail = await service.getById(USER_ID, ACCOUNT_ID, FOLDER_ID)

    expect(detail.breadcrumbs).toEqual([
      { id: 'f-mid', name: 'Familia' },
      { id: FOLDER_ID, name: 'Navidades' },
    ])
    expect(detail.owner).toEqual({ userId: 'owner-1', displayName: 'Dieguito' })
    expect(repo.findById).toHaveBeenCalledWith(FOLDER_ID, false, USER_ID)
    expect(detail.viewer).toEqual({ role: 'comment', canEdit: false, canShare: false })
    expect(detail.cover?.url).toBe('https://memories.test/accounts/a/m/1.jpg')
  })

  it('throws FOLDER_NOT_EMPTY with counts when deleting a non-empty folder', async () => {
    const repo = createRepoMock()
    const access = createAccessMock()
    access.resolveFolder.mockResolvedValue({
      role: 'owner',
      accountId: ACCOUNT_ID,
      highestAccessibleFolderId: FOLDER_ID,
    })
    repo.remove.mockResolvedValue({ status: 'not_empty', folderCount: 2, memoryCount: 5 })
    const service = new FoldersService(
      repo,
      access,
      createFakeStorage('memories'),
      createFakeStorage('avatars'),
    )

    const error: unknown = await service
      .remove(USER_ID, ACCOUNT_ID, FOLDER_ID)
      .catch((reason: unknown) => reason)

    expect(error).toBeInstanceOf(AppError)
    expect((error as AppError).code).toBe('FOLDER_NOT_EMPTY')
    expect((error as AppError).details).toEqual({ folderCount: 2, memoryCount: 5 })
  })

  it('sets valid cover, rejects INVALID_COVER, and falls back to auto cover when cleared', async () => {
    const repo = createRepoMock()
    const access = createAccessMock()
    access.resolveFolder.mockResolvedValue({
      role: 'owner',
      accountId: ACCOUNT_ID,
      highestAccessibleFolderId: FOLDER_ID,
    })
    access.getInheritingSubtreeFolderIds.mockResolvedValue([FOLDER_ID])
    const service = new FoldersService(
      repo,
      access,
      createFakeStorage('memories'),
      createFakeStorage('avatars'),
    )

    repo.setCover.mockResolvedValueOnce({ status: 'invalid_cover' })
    await expect(service.setCover(USER_ID, ACCOUNT_ID, FOLDER_ID, MEDIA_ID)).rejects.toMatchObject({
      code: 'INVALID_COVER',
    })

    repo.setCover.mockResolvedValueOnce({
      status: 'updated',
      cover: { mediaId: MEDIA_ID, storageKey: 'accounts/a/m/auto.jpg', isAuto: true },
    })
    const cleared = await service.setCover(USER_ID, ACCOUNT_ID, FOLDER_ID, null)
    expect(cleared.cover).toEqual({
      mediaId: MEDIA_ID,
      url: 'https://memories.test/accounts/a/m/auto.jpg',
      isAuto: true,
    })
  })
})
