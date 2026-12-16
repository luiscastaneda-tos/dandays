import { describe, expect, it, vi } from 'vitest'
import { AppError } from '../../shared/errors/app-error'
import type { FileStorage, SignedUpload } from '../../shared/storage/file-storage'
import type { LinkRequestsRepository } from './link-requests.repository'
import {
  doesCandidateMatchSender,
  LinkRequestsService,
  type StoredLinkRequestDetail,
} from './link-requests.service'

const CALLER_ID = '11111111-1111-4111-8111-111111111111'
const TARGET_ID = '22222222-2222-4222-8222-222222222222'
const ACCOUNT_ID = '33333333-3333-4333-8333-333333333333'
const PERSON_ID = '44444444-4444-4444-8444-444444444444'
const REQUEST_ID = '55555555-5555-4555-8555-555555555555'

function createFakeStorage(): FileStorage {
  return {
    createSignedUploadUrl: (path: string): Promise<SignedUpload> =>
      Promise.resolve({ path, uploadUrl: `https://storage.test/${path}`, token: 't' }),
    createSignedReadUrl: (path: string): Promise<string | null> =>
      Promise.resolve(`https://storage.test/${path}`),
    createSignedReadUrls: (paths: readonly string[]): Promise<ReadonlyMap<string, string>> =>
      Promise.resolve(new Map(paths.map((p) => [p, `https://storage.test/${p}`]))),
    stat: (): Promise<null> => Promise.resolve(null),
    delete: (): Promise<void> => Promise.resolve(),
  }
}

function createRepoMock(): {
  [K in keyof LinkRequestsRepository]: ReturnType<typeof vi.fn<LinkRequestsRepository[K]>>
} {
  return {
    createForPerson: vi.fn(),
    createPersonAndLink: vi.fn(),
    cancelForPerson: vi.fn(),
    findDetailForRecipient: vi.fn(),
    accept: vi.fn(),
    decline: vi.fn(),
  }
}

describe('LinkRequestsService', () => {
  it('matches candidate names ignoring accents and casing', () => {
    expect(doesCandidateMatchSender('Dieguito', 'Diego Martínez', 'diegomtz')).toBe(false)
    expect(doesCandidateMatchSender('Diego', 'Diego Martínez', 'diegomtz')).toBe(true)
    expect(doesCandidateMatchSender('martinez', 'Diego Martínez', 'diegomtz')).toBe(true)
    expect(doesCandidateMatchSender('diegomtz', 'Diego Martínez', 'diegomtz')).toBe(true)
  })

  it('rejects self-link requests before hitting the repository', async () => {
    const repo = createRepoMock()
    const service = new LinkRequestsService(repo, createFakeStorage())

    await expect(
      service.createForPerson(CALLER_ID, ACCOUNT_ID, PERSON_ID, CALLER_ID),
    ).rejects.toMatchObject({ code: 'CANNOT_LINK_SELF' })
    expect(repo.createForPerson).not.toHaveBeenCalled()

    await expect(
      service.createPersonAndLink(CALLER_ID, ACCOUNT_ID, {
        userId: CALLER_ID,
        nickname: null,
        relationship: null,
        tagIds: [],
      }),
    ).rejects.toMatchObject({ code: 'CANNOT_LINK_SELF' })
    expect(repo.createPersonAndLink).not.toHaveBeenCalled()
  })

  it('exposes incoming linkRequestId details on cross-request conflict', async () => {
    const repo = createRepoMock()
    repo.createForPerson.mockResolvedValue({
      status: 'incoming_exists',
      linkRequestId: REQUEST_ID,
    })
    const service = new LinkRequestsService(repo, createFakeStorage())

    const error: unknown = await service
      .createForPerson(CALLER_ID, ACCOUNT_ID, PERSON_ID, TARGET_ID)
      .catch((reason: unknown) => reason)

    expect(error).toBeInstanceOf(AppError)
    expect((error as AppError).code).toBe('INCOMING_LINK_REQUEST_EXISTS')
    expect((error as AppError).details).toEqual({ linkRequestId: REQUEST_ID })
  })

  it('maps daily limit reached to LINK_REQUEST_LIMIT_REACHED (429)', async () => {
    const repo = createRepoMock()
    repo.createPersonAndLink.mockResolvedValue({ status: 'daily_limit_reached' })
    const service = new LinkRequestsService(repo, createFakeStorage())

    await expect(
      service.createPersonAndLink(CALLER_ID, ACCOUNT_ID, {
        userId: TARGET_ID,
        nickname: 'Ana',
        relationship: 'Amiga',
        tagIds: [],
      }),
    ).rejects.toMatchObject({ code: 'LINK_REQUEST_LIMIT_REACHED', status: 429 })
  })

  it('maps paused link requests to LINK_REQUESTS_PAUSED (403) on both endpoints', async () => {
    const repo = createRepoMock()
    repo.createForPerson.mockResolvedValue({ status: 'requests_paused' })
    repo.createPersonAndLink.mockResolvedValue({ status: 'requests_paused' })
    const service = new LinkRequestsService(repo, createFakeStorage())

    await expect(
      service.createForPerson(CALLER_ID, ACCOUNT_ID, PERSON_ID, TARGET_ID),
    ).rejects.toMatchObject({ code: 'LINK_REQUESTS_PAUSED', status: 403 })

    await expect(
      service.createPersonAndLink(CALLER_ID, ACCOUNT_ID, {
        userId: TARGET_ID,
        nickname: 'Ana',
        relationship: 'Amiga',
        tagIds: [],
      }),
    ).rejects.toMatchObject({ code: 'LINK_REQUESTS_PAUSED', status: 403 })
  })

  it('ranks matching unlinked candidates first and signs avatars on getDetail', async () => {
    const repo = createRepoMock()
    const detail: StoredLinkRequestDetail = {
      id: REQUEST_ID,
      status: 'pending',
      from: {
        userId: TARGET_ID,
        displayName: 'Diego Martínez',
        username: 'diegomtz',
        avatarPath: 'users/diego/a.png',
      },
      senderPerson: { relationship: 'Hermana', nickname: 'Ana' },
      recipientDisplayName: 'Ana Ruiz',
      alreadyLinkedPerson: null,
      unlinkedCandidates: [
        { personId: 'p-1', displayName: 'Abuela', relationship: 'Abuela', avatarPath: null },
        {
          personId: 'p-2',
          displayName: 'Diego',
          relationship: 'Hermano',
          avatarPath: 'persons/acc/d.png',
        },
      ],
    }
    repo.findDetailForRecipient.mockResolvedValue(detail)
    const service = new LinkRequestsService(repo, createFakeStorage())

    const result = await service.getDetail(CALLER_ID, ACCOUNT_ID, REQUEST_ID)

    expect(result.theirLabel).toBe('Hermana')
    expect(result.from.avatarUrl).toBe('https://storage.test/users/diego/a.png')
    expect(result.suggestions.map((s) => s.personId)).toEqual(['p-2', 'p-1'])
    expect(result.suggestions[0]?.matchesName).toBe(true)
    expect(result.suggestions[0]?.avatarUrl).toBe('https://storage.test/persons/acc/d.png')
    expect(result.suggestions[1]?.matchesName).toBe(false)
  })

  it('throws LINK_REQUEST_NOT_PENDING when canceling or declining a non-pending request', async () => {
    const repo = createRepoMock()
    repo.cancelForPerson.mockResolvedValue({ status: 'not_pending' })
    repo.decline.mockResolvedValue({ status: 'not_pending' })
    const service = new LinkRequestsService(repo, createFakeStorage())

    await expect(service.cancelForPerson(ACCOUNT_ID, PERSON_ID)).rejects.toMatchObject({
      code: 'LINK_REQUEST_NOT_PENDING',
    })
    await expect(service.decline(CALLER_ID, REQUEST_ID)).rejects.toMatchObject({
      code: 'LINK_REQUEST_NOT_PENDING',
    })
  })
})
