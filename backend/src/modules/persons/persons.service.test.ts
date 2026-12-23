import { beforeEach, describe, expect, it } from 'vitest'
import { AppError } from '../../shared/errors/app-error'
import type { ErrorCode } from '../../shared/errors/error-catalog'
import { AVATAR_MAX_BYTES, AVATAR_READ_URL_TTL_SECONDS } from '../../shared/storage/avatar'
import type { FileStorage, SignedUpload } from '../../shared/storage/file-storage'
import { createPersonBodySchema, personSchema, updatePersonBodySchema } from './persons.schemas'
import type { PersonsRepository } from './persons.repository'
import {
  type CreatePersonInput,
  type CreatePersonResult,
  type ListPersonsQuery,
  type LoadGraphResult,
  type PersonsGraphEdge,
  PersonsService,
  type RemovePersonResult,
  type StoredGraphNode,
  type StoredListPersonsResult,
  type StoredPerson,
  type UpdatePersonInput,
  type UpdatePersonResult,
} from './persons.service'

const ACCOUNT_A = '11111111-1111-4111-8111-111111111111'
const ACCOUNT_B = '22222222-2222-4222-8222-222222222222'
const TAG_FAMILIA = '33333333-3333-4333-8333-333333333333'
const TAG_FUTBOL = '44444444-4444-4444-8444-444444444444'
const TAG_FOREIGN = '55555555-5555-4555-8555-555555555555'
const AVATAR_FILE_1 = '9b2f6c1e-5a3d-4e7f-8b9c-0d1e2f3a4b5c.webp'
const AVATAR_FILE_2 = '7c4e8a2f-1b6d-4c9e-8a2b-3c4d5e6f7a8b.png'

class FakeFileStorage implements FileStorage {
  readonly uploads: string[] = []
  readonly signedBatches: (readonly string[])[] = []
  readonly deleted: string[] = []

  createSignedUploadUrl(path: string): Promise<SignedUpload> {
    this.uploads.push(path)
    return Promise.resolve({ path, uploadUrl: `https://storage.test/upload/${path}`, token: 't' })
  }

  createSignedReadUrl(path: string, expiresInSeconds: number): Promise<string | null> {
    return Promise.resolve(`https://storage.test/read/${path}?ttl=${String(expiresInSeconds)}`)
  }

  createSignedReadUrls(
    paths: readonly string[],
    expiresInSeconds: number,
  ): Promise<ReadonlyMap<string, string>> {
    this.signedBatches.push(paths)
    return Promise.resolve(
      new Map(
        paths.map((path) => [
          path,
          `https://storage.test/read/${path}?ttl=${String(expiresInSeconds)}`,
        ]),
      ),
    )
  }

  stat(): Promise<null> {
    return Promise.resolve(null)
  }

  delete(path: string): Promise<void> {
    this.deleted.push(path)
    return Promise.resolve()
  }
}

class FakePersonsRepository implements PersonsRepository {
  private readonly rows = new Map<string, { accountId: string; person: StoredPerson }>()
  private readonly tagsByAccount = new Map<string, Map<string, string>>([
    [
      ACCOUNT_A,
      new Map([
        [TAG_FAMILIA, 'familia'],
        [TAG_FUTBOL, 'futbol'],
      ]),
    ],
    [ACCOUNT_B, new Map([[TAG_FOREIGN, 'trabajo']])],
  ])
  graphMe: { displayName: string; avatarPath: string | null } = {
    displayName: 'Ana Ruiz',
    avatarPath: null,
  }
  graphEdges: readonly PersonsGraphEdge[] = []
  private sequence = 0

  seed(accountId: string, person: StoredPerson): void {
    this.rows.set(person.id, { accountId, person })
  }

  listByAccount(accountId: string, query: ListPersonsQuery): Promise<StoredListPersonsResult> {
    const owned = [...this.rows.values()]
      .filter((entry) => entry.accountId === accountId)
      .map((entry) => entry.person)
    const linkedCount = owned.filter((person) => person.linkedUser !== null).length
    const filtered = owned.filter((person) => {
      if (query.linked === true && person.linkedUser === null) {
        return false
      }
      if (query.linked === false && person.linkedUser !== null) {
        return false
      }
      if (query.tagId !== undefined && !person.tags.some((tag) => tag.id === query.tagId)) {
        return false
      }
      if (query.q !== undefined) {
        const needle = query.q.toLowerCase()
        const haystacks = [
          person.fullName,
          person.nickname,
          person.relationship,
          person.linkedUser?.displayName,
          person.linkedUser?.username,
        ]
        return haystacks.some((value) => value?.toLowerCase().includes(needle) === true)
      }
      return true
    })
    return Promise.resolve({
      items: filtered.slice(0, query.limit),
      nextCursor: filtered.length > query.limit ? (filtered[query.limit - 1]?.id ?? null) : null,
      summary: {
        total: owned.length,
        linked: linkedCount,
        unlinked: owned.length - linkedCount,
      },
    })
  }

  listWithBirthday(accountId: string): Promise<readonly StoredPerson[]> {
    return Promise.resolve(
      [...this.rows.values()]
        .filter((entry) => entry.accountId === accountId && entry.person.birthday !== null)
        .map((entry) => entry.person),
    )
  }

  loadGraph(
    _callerUserId: string,
    accountId: string,
    tagId: string | undefined,
    maxNodes: number,
  ): Promise<LoadGraphResult> {
    if (tagId !== undefined) {
      const ownedTags = this.tagsByAccount.get(accountId)
      if (ownedTags?.has(tagId) !== true) {
        return Promise.resolve({ status: 'tag_not_found' })
      }
    }
    const owned = [...this.rows.values()]
      .filter((entry) => entry.accountId === accountId)
      .map((entry) => entry.person)
      .filter(
        (person) => tagId === undefined || person.tags.some((personTag) => personTag.id === tagId),
      )
    const nodes: StoredGraphNode[] = owned.map((person) => ({
      personId: person.id,
      displayName: person.nickname ?? person.fullName ?? person.linkedUser?.displayName ?? '',
      relationship: person.relationship,
      username: person.linkedUser?.username ?? null,
      avatarPath: person.avatarPath ?? person.linkedUser?.avatarPath ?? null,
      linked: person.linkedUser !== null,
    }))
    const truncated = nodes.length > maxNodes
    const selected = truncated ? nodes.slice(0, maxNodes) : nodes
    const selectedIds = new Set(selected.map((node) => node.personId))
    return Promise.resolve({
      status: 'ok',
      me: this.graphMe,
      nodes: selected,
      edges: this.graphEdges.filter(
        (edge) => selectedIds.has(edge.fromPersonId) && selectedIds.has(edge.toPersonId),
      ),
      truncated,
    })
  }

  findById(accountId: string, personId: string): Promise<StoredPerson | null> {
    const entry = this.rows.get(personId)
    return Promise.resolve(entry?.accountId === accountId ? entry.person : null)
  }

  create(accountId: string, input: CreatePersonInput): Promise<CreatePersonResult> {
    const ownedTags = this.tagsByAccount.get(accountId) ?? new Map<string, string>()
    if (!input.tagIds.every((id) => ownedTags.has(id))) {
      return Promise.resolve({ status: 'invalid_tags' })
    }
    this.sequence += 1
    const now = '2026-12-11T19:00:00.000Z'
    const person: StoredPerson = {
      id: `person-${String(this.sequence)}`,
      fullName: input.fullName ?? null,
      nickname: input.nickname ?? null,
      relationship: input.relationship,
      birthday: input.birthday,
      lifeStatus: input.lifeStatus,
      phone: input.phone,
      email: input.email,
      avatarPath: input.avatarPath,
      linkedUser: null,
      pendingLink: null,
      tags: input.tagIds.map((id) => ({ id, name: ownedTags.get(id) ?? '' })),
      createdAt: now,
      updatedAt: now,
    }
    this.rows.set(person.id, { accountId, person })
    return Promise.resolve({ status: 'created', person })
  }

  update(
    accountId: string,
    personId: string,
    input: UpdatePersonInput,
  ): Promise<UpdatePersonResult> {
    const entry = this.rows.get(personId)
    if (entry?.accountId !== accountId) {
      return Promise.resolve({ status: 'not_found' })
    }
    const nextFullName = input.fullName === undefined ? entry.person.fullName : input.fullName
    const nextNickname = input.nickname === undefined ? entry.person.nickname : input.nickname
    if (entry.person.linkedUser === null && nextFullName === null && nextNickname === null) {
      return Promise.resolve({ status: 'name_required' })
    }
    const ownedTags = this.tagsByAccount.get(accountId) ?? new Map<string, string>()
    if (input.tagIds !== undefined && !input.tagIds.every((id) => ownedTags.has(id))) {
      return Promise.resolve({ status: 'invalid_tags' })
    }
    const previousAvatarPath = entry.person.avatarPath
    const updated: StoredPerson = {
      ...entry.person,
      fullName: nextFullName,
      nickname: nextNickname,
      relationship:
        input.relationship === undefined ? entry.person.relationship : input.relationship,
      birthday: input.birthday === undefined ? entry.person.birthday : input.birthday,
      lifeStatus: input.lifeStatus ?? entry.person.lifeStatus,
      phone: input.phone === undefined ? entry.person.phone : input.phone,
      email: input.email === undefined ? entry.person.email : input.email,
      avatarPath: input.avatarPath === undefined ? entry.person.avatarPath : input.avatarPath,
      tags:
        input.tagIds === undefined
          ? entry.person.tags
          : input.tagIds.map((id) => ({ id, name: ownedTags.get(id) ?? '' })),
    }
    this.rows.set(personId, { accountId, person: updated })
    return Promise.resolve({ status: 'updated', person: updated, previousAvatarPath })
  }

  remove(accountId: string, personId: string): Promise<RemovePersonResult> {
    const entry = this.rows.get(personId)
    if (entry?.accountId !== accountId) {
      return Promise.resolve({ status: 'not_found' })
    }
    this.rows.delete(personId)
    return Promise.resolve({ status: 'deleted', avatarPath: entry.person.avatarPath })
  }
}

async function expectAppError(promise: Promise<unknown>, code: ErrorCode): Promise<AppError> {
  const error: unknown = await promise.then(
    () => null,
    (reason: unknown) => reason,
  )
  expect(error).toBeInstanceOf(AppError)
  const appError = error as AppError
  expect(appError.code).toBe(code)
  return appError
}

describe('PersonsService', () => {
  let repository: FakePersonsRepository
  let storage: FakeFileStorage
  let service: PersonsService

  beforeEach(() => {
    repository = new FakePersonsRepository()
    storage = new FakeFileStorage()
    service = new PersonsService(repository, storage)
  })

  it('creates an unlinked person with optional birthday, relationship, avatar and deduplicated tags', async () => {
    const avatarPath = `persons/${ACCOUNT_A}/${AVATAR_FILE_1}`
    const person = await service.create(ACCOUNT_A, {
      nickname: 'Firulais',
      relationship: 'Mascota',
      birthday: '2021-05-10',
      lifeStatus: 'deceased',
      phone: '+52 55 1234 5678',
      email: 'ana@correo.com',
      avatarPath,
      tagIds: [TAG_FAMILIA, TAG_FAMILIA],
    })
    expect(person.lifeStatus).toBe('deceased')
    expect(person.phone).toBe('+52 55 1234 5678')
    expect(person.email).toBe('ana@correo.com')

    expect(person.displayName).toBe('Firulais')
    expect(person.birthday).toBe('2021-05-10')
    expect(person.linkedUser).toBeNull()
    expect(person.hasCustomAvatar).toBe(true)
    expect(person.avatarUrl).toBe(
      `https://storage.test/read/${avatarPath}?ttl=${String(AVATAR_READ_URL_TTL_SECONDS)}`,
    )
    expect(person.tags).toEqual([{ id: TAG_FAMILIA, name: 'familia' }])
  })

  it('rejects foreign tagIds on create and update', async () => {
    await expectAppError(
      service.create(ACCOUNT_A, {
        nickname: 'Ana',
        relationship: null,
        birthday: null,
        lifeStatus: 'unknown',
        phone: null,
        email: null,
        avatarPath: null,
        tagIds: [TAG_FOREIGN],
      }),
      'VALIDATION_ERROR',
    )

    const created = await service.create(ACCOUNT_A, {
      nickname: 'Ana',
      relationship: null,
      birthday: null,
      lifeStatus: 'unknown',
      phone: null,
      email: null,
      avatarPath: null,
      tagIds: [],
    })
    await expectAppError(
      service.update(ACCOUNT_A, created.id, { tagIds: [TAG_FOREIGN] }),
      'VALIDATION_ERROR',
    )
  })

  it('rejects avatar paths outside the active account folder on create and update', async () => {
    await expectAppError(
      service.create(ACCOUNT_A, {
        nickname: 'Ana',
        relationship: null,
        birthday: null,
        lifeStatus: 'unknown',
        phone: null,
        email: null,
        avatarPath: `persons/${ACCOUNT_B}/${AVATAR_FILE_1}`,
        tagIds: [],
      }),
      'VALIDATION_ERROR',
    )

    const created = await service.create(ACCOUNT_A, {
      nickname: 'Ana',
      relationship: null,
      birthday: null,
      lifeStatus: 'unknown',
      phone: null,
      email: null,
      avatarPath: null,
      tagIds: [],
    })

    await expectAppError(
      service.update(ACCOUNT_A, created.id, {
        avatarPath: `users/${ACCOUNT_A}/${AVATAR_FILE_1}`,
      }),
      'VALIDATION_ERROR',
    )
  })

  it('supports creating with only fullName, only nickname, both, and rejects neither', async () => {
    const onlyFullName = await service.create(ACCOUNT_A, {
      fullName: 'Ana Sofía Ruiz',
      relationship: null,
      birthday: null,
      lifeStatus: 'unknown',
      phone: null,
      email: null,
      avatarPath: null,
      tagIds: [],
    })
    expect(onlyFullName.fullName).toBe('Ana Sofía Ruiz')
    expect(onlyFullName.nickname).toBeNull()
    expect(onlyFullName.displayName).toBe('Ana Sofía Ruiz')

    const onlyNickname = await service.create(ACCOUNT_A, {
      nickname: 'Anita',
      relationship: null,
      birthday: null,
      lifeStatus: 'unknown',
      phone: null,
      email: null,
      avatarPath: null,
      tagIds: [],
    })
    expect(onlyNickname.fullName).toBeNull()
    expect(onlyNickname.nickname).toBe('Anita')
    expect(onlyNickname.displayName).toBe('Anita')

    const both = await service.create(ACCOUNT_A, {
      fullName: 'Diego Martínez',
      nickname: 'Dieguito',
      relationship: null,
      birthday: null,
      lifeStatus: 'unknown',
      phone: null,
      email: null,
      avatarPath: null,
      tagIds: [],
    })
    expect(both.fullName).toBe('Diego Martínez')
    expect(both.nickname).toBe('Dieguito')
    expect(both.displayName).toBe('Dieguito')

    const searchByFullName = await service.list(ACCOUNT_A, { q: 'Martínez', limit: 50 })
    expect(searchByFullName.items.map((item) => item.id)).toEqual([both.id])

    await expectAppError(
      service.create(ACCOUNT_A, {
        fullName: '   ',
        nickname: null,
        relationship: null,
        birthday: null,
        lifeStatus: 'unknown',
        phone: null,
        email: null,
        avatarPath: null,
        tagIds: [],
      }),
      'VALIDATION_ERROR',
    )
  })

  it('prevents clearing both fullName and nickname on an unlinked person, but allows it on a linked person', async () => {
    const unlinkedNicknameOnly = await service.create(ACCOUNT_A, {
      nickname: 'Tía Ana',
      relationship: 'Tía',
      birthday: null,
      lifeStatus: 'unknown',
      phone: null,
      email: null,
      avatarPath: null,
      tagIds: [],
    })

    await expectAppError(
      service.update(ACCOUNT_A, unlinkedNicknameOnly.id, { nickname: null }),
      'VALIDATION_ERROR',
    )

    const unlinkedBoth = await service.create(ACCOUNT_A, {
      fullName: 'Ana Sofía Ruiz',
      nickname: 'Tía Ana',
      relationship: 'Tía',
      birthday: null,
      lifeStatus: 'unknown',
      phone: null,
      email: null,
      avatarPath: null,
      tagIds: [],
    })

    const afterClearingNickname = await service.update(ACCOUNT_A, unlinkedBoth.id, {
      nickname: null,
    })
    expect(afterClearingNickname.nickname).toBeNull()
    expect(afterClearingNickname.fullName).toBe('Ana Sofía Ruiz')
    expect(afterClearingNickname.displayName).toBe('Ana Sofía Ruiz')

    await expectAppError(
      service.update(ACCOUNT_A, unlinkedBoth.id, { fullName: null }),
      'VALIDATION_ERROR',
    )

    const customPath = `persons/${ACCOUNT_A}/${AVATAR_FILE_1}`
    const linkedPath = `users/user-ana/${AVATAR_FILE_2}`
    repository.seed(ACCOUNT_A, {
      id: 'linked-1',
      fullName: 'Ana Sofía Ruiz',
      nickname: 'Ana de la prepa',
      relationship: 'Amiga',
      birthday: null,
      lifeStatus: 'unknown',
      phone: null,
      email: null,
      avatarPath: customPath,
      linkedUser: {
        id: 'user-ana',
        username: 'ana.ruiz',
        displayName: 'Ana Ruiz',
        avatarPath: linkedPath,
      },
      pendingLink: null,
      tags: [{ id: TAG_FUTBOL, name: 'futbol' }],
      createdAt: '2026-12-11T19:00:00.000Z',
      updatedAt: '2026-12-11T19:00:00.000Z',
    })

    const clearedNickname = await service.update(ACCOUNT_A, 'linked-1', { nickname: null })
    expect(clearedNickname.nickname).toBeNull()
    expect(clearedNickname.displayName).toBe('Ana Sofía Ruiz')

    const clearedBoth = await service.update(ACCOUNT_A, 'linked-1', { fullName: null })
    expect(clearedBoth.nickname).toBeNull()
    expect(clearedBoth.fullName).toBeNull()
    expect(clearedBoth.displayName).toBe('Ana Ruiz')
    expect(clearedBoth.hasCustomAvatar).toBe(true)
    expect(clearedBoth.avatarUrl).toContain(customPath)
    expect(clearedBoth.linkedUser?.avatarUrl).toContain(linkedPath)
  })

  it('batch-signs avatars in list and falls back to linkedUser avatar when custom avatar is absent', async () => {
    const customPath = `persons/${ACCOUNT_A}/${AVATAR_FILE_1}`
    const linkedPath = `users/user-ana/${AVATAR_FILE_2}`
    await service.create(ACCOUNT_A, {
      nickname: 'Firulais',
      relationship: 'Mascota',
      birthday: null,
      lifeStatus: 'unknown',
      phone: null,
      email: null,
      avatarPath: customPath,
      tagIds: [TAG_FAMILIA],
    })
    repository.seed(ACCOUNT_A, {
      id: 'linked-1',
      fullName: null,
      nickname: null,
      relationship: 'Prima',
      birthday: '1995-04-18',
      lifeStatus: 'unknown',
      phone: null,
      email: null,
      avatarPath: null,
      linkedUser: {
        id: 'user-ana',
        username: 'ana.ruiz',
        displayName: 'Ana Ruiz',
        avatarPath: linkedPath,
      },
      pendingLink: null,
      tags: [{ id: TAG_FUTBOL, name: 'futbol' }],
      createdAt: '2026-12-11T19:00:00.000Z',
      updatedAt: '2026-12-11T19:00:00.000Z',
    })

    storage.signedBatches.length = 0
    const all = await service.list(ACCOUNT_A, { limit: 50 })
    expect(storage.signedBatches).toEqual([[customPath, linkedPath]])
    expect(all.items[0]?.avatarUrl).toContain(customPath)
    expect(all.items[1]?.avatarUrl).toContain(linkedPath)
    expect(all.items[1]?.hasCustomAvatar).toBe(false)

    const linkedOnly = await service.list(ACCOUNT_A, { linked: true, limit: 50 })
    expect(linkedOnly.items).toHaveLength(1)
    expect(linkedOnly.items[0]?.displayName).toBe('Ana Ruiz')
    expect(linkedOnly.summary).toEqual({ total: 2, linked: 1, unlinked: 1 })

    const byTag = await service.list(ACCOUNT_A, { tagId: TAG_FAMILIA, limit: 50 })
    expect(byTag.items.map((person) => person.displayName)).toEqual(['Firulais'])
  })

  it('deletes the previous custom avatar when replaced, cleared, or when the person is deleted', async () => {
    const firstPath = `persons/${ACCOUNT_A}/${AVATAR_FILE_1}`
    const secondPath = `persons/${ACCOUNT_A}/${AVATAR_FILE_2}`
    const created = await service.create(ACCOUNT_A, {
      nickname: 'Ana',
      relationship: null,
      birthday: null,
      lifeStatus: 'unknown',
      phone: null,
      email: null,
      avatarPath: firstPath,
      tagIds: [],
    })

    await service.update(ACCOUNT_A, created.id, { relationship: 'Amiga' })
    expect(storage.deleted).toEqual([])

    await service.update(ACCOUNT_A, created.id, { avatarPath: secondPath })
    expect(storage.deleted).toEqual([firstPath])

    await service.update(ACCOUNT_A, created.id, { avatarPath: null })
    expect(storage.deleted).toEqual([firstPath, secondPath])

    await service.update(ACCOUNT_A, created.id, { avatarPath: firstPath })
    await service.remove(ACCOUNT_A, created.id)
    expect(storage.deleted).toEqual([firstPath, secondPath, firstPath])
  })

  it('creates an avatar upload ticket inside the account persons folder and enforces max size', async () => {
    const upload = await service.createAvatarUpload(ACCOUNT_A, {
      contentType: 'image/webp',
      sizeBytes: AVATAR_MAX_BYTES,
    })

    expect(upload.path).toMatch(new RegExp(`^persons/${ACCOUNT_A}/[0-9a-f-]{36}\\.webp$`))
    expect(storage.uploads).toEqual([upload.path])

    await expectAppError(
      service.createAvatarUpload(ACCOUNT_A, {
        contentType: 'image/png',
        sizeBytes: AVATAR_MAX_BYTES + 1,
      }),
      'VALIDATION_ERROR',
    )
    expect(storage.uploads).toHaveLength(1)
  })

  it('returns NOT_FOUND when reading, updating or deleting a person outside the account', async () => {
    const person = await service.create(ACCOUNT_A, {
      nickname: 'Ana',
      relationship: null,
      birthday: null,
      lifeStatus: 'unknown',
      phone: null,
      email: null,
      avatarPath: null,
      tagIds: [],
    })

    await expectAppError(service.getById(ACCOUNT_B, person.id), 'NOT_FOUND')
    await expectAppError(
      service.update(ACCOUNT_B, person.id, { relationship: 'Amiga' }),
      'NOT_FOUND',
    )
    await expectAppError(service.remove(ACCOUNT_B, person.id), 'NOT_FOUND')

    await service.remove(ACCOUNT_A, person.id)
    await expectAppError(service.getById(ACCOUNT_A, person.id), 'NOT_FOUND')
  })

  it('lists upcoming birthdays of the account only, soonest first', async () => {
    const mama = await service.create(ACCOUNT_A, {
      nickname: 'Mamá',
      relationship: null,
      birthday: '1965-12-16',
      lifeStatus: 'unknown',
      phone: null,
      email: null,
      avatarPath: null,
      tagIds: [],
    })
    const diego = await service.create(ACCOUNT_A, {
      nickname: 'Diego',
      relationship: null,
      birthday: '1992-12-28',
      lifeStatus: 'unknown',
      phone: null,
      email: null,
      avatarPath: null,
      tagIds: [],
    })
    await service.create(ACCOUNT_A, {
      nickname: 'Sin fecha',
      relationship: null,
      birthday: null,
      lifeStatus: 'unknown',
      phone: null,
      email: null,
      avatarPath: null,
      tagIds: [],
    })
    await service.create(ACCOUNT_B, {
      nickname: 'Otra cuenta',
      relationship: null,
      birthday: '1990-12-17',
      lifeStatus: 'unknown',
      phone: null,
      email: null,
      avatarPath: null,
      tagIds: [],
    })

    const result = await service.upcomingBirthdays(ACCOUNT_A, {
      date: '2026-12-15',
      days: 30,
      limit: 5,
    })

    expect(result.items.map((item) => [item.person.id, item.daysUntil, item.turnsAge])).toEqual([
      [mama.id, 1, 61],
      [diego.id, 13, 34],
    ])
  })

  it('builds the network graph with sorted nodes, batch-signed avatars, and mutual edges', async () => {
    const meAvatarPath = `users/me/${AVATAR_FILE_1}`
    const diegoAvatarPath = `users/diego/${AVATAR_FILE_2}`
    repository.graphMe = { displayName: 'Ana Ruiz', avatarPath: meAvatarPath }
    repository.seed(ACCOUNT_A, {
      id: 'person-pau',
      fullName: null,
      nickname: 'Pau',
      relationship: 'Prima',
      birthday: null,
      lifeStatus: 'unknown',
      phone: null,
      email: null,
      avatarPath: null,
      linkedUser: {
        id: 'user-pau',
        username: 'pau.ruiz',
        displayName: 'Paula Ruiz',
        avatarPath: null,
      },
      pendingLink: null,
      tags: [{ id: TAG_FAMILIA, name: 'familia' }],
      createdAt: '2026-12-11T19:00:00.000Z',
      updatedAt: '2026-12-11T19:00:00.000Z',
    })
    repository.seed(ACCOUNT_A, {
      id: 'person-diego',
      fullName: null,
      nickname: 'Diego',
      relationship: 'Hermano',
      birthday: null,
      lifeStatus: 'unknown',
      phone: null,
      email: null,
      avatarPath: null,
      linkedUser: {
        id: 'user-diego',
        username: 'diegomtz',
        displayName: 'Diego Martínez',
        avatarPath: diegoAvatarPath,
      },
      pendingLink: null,
      tags: [{ id: TAG_FAMILIA, name: 'familia' }],
      createdAt: '2026-12-11T19:00:00.000Z',
      updatedAt: '2026-12-11T19:00:00.000Z',
    })
    repository.graphEdges = [{ fromPersonId: 'person-diego', toPersonId: 'person-pau' }]

    storage.signedBatches.length = 0
    const graph = await service.getGraph('user-me', ACCOUNT_A, { tagId: TAG_FAMILIA })

    expect(storage.signedBatches).toEqual([[meAvatarPath, diegoAvatarPath]])
    expect(graph.me.displayName).toBe('Ana Ruiz')
    expect(graph.me.avatarUrl).toContain(meAvatarPath)
    expect(graph.nodes.map((node) => node.displayName)).toEqual(['Diego', 'Pau'])
    expect(graph.nodes[0]?.username).toBe('diegomtz')
    expect(graph.nodes[0]?.linked).toBe(true)
    expect(graph.edges).toEqual([{ fromPersonId: 'person-diego', toPersonId: 'person-pau' }])
    expect(graph.truncated).toBe(false)
  })

  it('throws NOT_FOUND when requesting graph with a tag from another account', async () => {
    await expectAppError(
      service.getGraph('user-me', ACCOUNT_A, { tagId: TAG_FOREIGN }),
      'NOT_FOUND',
    )
  })

  it('validates fullName and nickname rules in person schemas', () => {
    expect(createPersonBodySchema.parse({ fullName: '  Ana Ruiz  ', nickname: '   ' })).toEqual({
      fullName: 'Ana Ruiz',
      nickname: null,
    })
    expect(createPersonBodySchema.parse({ nickname: '  Anita  ' })).toEqual({
      nickname: 'Anita',
    })
    expect(createPersonBodySchema.safeParse({}).success).toBe(false)
    expect(createPersonBodySchema.safeParse({ fullName: '   ', nickname: '' }).success).toBe(false)
    expect(createPersonBodySchema.safeParse({ fullName: 'a'.repeat(81) }).success).toBe(false)
    expect(updatePersonBodySchema.parse({ fullName: '' })).toEqual({ fullName: null })
    expect(personSchema.shape.fullName.safeParse(null).success).toBe(true)
  })
})
