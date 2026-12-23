import { beforeEach, describe, expect, it } from 'vitest'
import { AppError } from '../../shared/errors/app-error'
import type { ErrorCode } from '../../shared/errors/error-catalog'
import { AVATAR_READ_URL_TTL_SECONDS } from '../../shared/storage/avatar'
import type { FileStorage, SignedUpload } from '../../shared/storage/file-storage'
import type { PersonRelationsRepository } from './person-relations.repository'
import {
  createPersonRelationBodySchema,
  updatePersonRelationBodySchema,
} from './person-relations.schemas'
import { PersonRelationsService } from './person-relations.service'
import type {
  CreatePersonRelationInput,
  CreatePersonRelationOutcome,
  ListPersonRelationsOutcome,
  StoredPersonRelation,
  StoredRelationPerson,
  StoredUpdatePersonRelationInput,
} from './person-relations.types'

const ACCOUNT_A = '11111111-1111-4111-8111-111111111111'
const ACCOUNT_B = '22222222-2222-4222-8222-222222222222'
const PATY_ID = 'aaaa1111-1111-4111-8111-111111111111'
const ARMANDO_ID = 'bbbb2222-2222-4222-8222-222222222222'
const TOBY_ID = 'cccc3333-3333-4333-8333-333333333333'
const ROCIO_ID = 'dddd4444-4444-4444-8444-444444444444'
const CARLOS_ID = 'eeee5555-5555-4555-8555-555555555555'
const FOREIGN_PERSON_ID = 'ffff6666-6666-4666-8666-666666666666'
const UNKNOWN_ID = '99999999-9999-4999-8999-999999999999'

class FakeFileStorage implements FileStorage {
  readonly signedBatches: (readonly string[])[] = []

  createSignedUploadUrl(path: string): Promise<SignedUpload> {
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

  delete(): Promise<void> {
    return Promise.resolve()
  }
}

class FakePersonRelationsRepository implements PersonRelationsRepository {
  private readonly persons = new Map<
    string,
    { readonly accountId: string; readonly person: StoredRelationPerson }
  >()
  private readonly relations = new Map<string, StoredPersonRelation>()
  private sequence = 0

  seedPerson(accountId: string, person: StoredRelationPerson): void {
    this.persons.set(person.id, { accountId, person })
  }

  listForPerson(accountId: string, personId: string): Promise<ListPersonRelationsOutcome> {
    const entry = this.persons.get(personId)
    if (entry?.accountId !== accountId) {
      return Promise.resolve({ status: 'person_not_found' })
    }
    const matching = [...this.relations.values()].filter(
      (row) =>
        row.accountId === accountId &&
        (row.personId === personId || row.relatedPersonId === personId),
    )
    return Promise.resolve({ status: 'ok', relations: matching })
  }

  create(
    accountId: string,
    personId: string,
    input: CreatePersonRelationInput,
  ): Promise<CreatePersonRelationOutcome> {
    const personEntry = this.persons.get(personId)
    if (personEntry?.accountId !== accountId) {
      return Promise.resolve({ status: 'person_not_found' })
    }
    const relatedEntry = this.persons.get(input.relatedPersonId)
    if (relatedEntry?.accountId !== accountId) {
      return Promise.resolve({ status: 'related_person_not_found' })
    }
    const existing = [...this.relations.values()].find(
      (row) =>
        row.accountId === accountId &&
        ((row.personId === personId && row.relatedPersonId === input.relatedPersonId) ||
          (row.personId === input.relatedPersonId && row.relatedPersonId === personId)),
    )
    if (existing !== undefined) {
      return Promise.resolve({ status: 'already_exists', relationId: existing.id })
    }
    this.sequence += 1
    const id = `rel-${String(this.sequence).padStart(4, '0')}`
    const created: StoredPersonRelation = {
      id,
      accountId,
      personId,
      relatedPersonId: input.relatedPersonId,
      kind: input.kind,
      relatedForm: input.form,
      personForm: input.inverseForm,
      person: personEntry.person,
      relatedPerson: relatedEntry.person,
    }
    this.relations.set(id, created)
    return Promise.resolve({ status: 'created', relation: created })
  }

  findByIdForPerson(
    accountId: string,
    personId: string,
    relationId: string,
  ): Promise<StoredPersonRelation | null> {
    const row = this.relations.get(relationId)
    if (
      row?.accountId !== accountId ||
      (row.personId !== personId && row.relatedPersonId !== personId)
    ) {
      return Promise.resolve(null)
    }
    return Promise.resolve(row)
  }

  update(
    accountId: string,
    relationId: string,
    input: StoredUpdatePersonRelationInput,
  ): Promise<StoredPersonRelation | null> {
    const existing = this.relations.get(relationId)
    if (existing?.accountId !== accountId) {
      return Promise.resolve(null)
    }
    const updated: StoredPersonRelation = {
      ...existing,
      kind: input.kind ?? existing.kind,
      relatedForm: input.relatedForm ?? existing.relatedForm,
      personForm: input.personForm ?? existing.personForm,
    }
    this.relations.set(relationId, updated)
    return Promise.resolve(updated)
  }

  remove(accountId: string, personId: string, relationId: string): Promise<boolean> {
    const existing = this.relations.get(relationId)
    if (
      existing?.accountId !== accountId ||
      (existing.personId !== personId && existing.relatedPersonId !== personId)
    ) {
      return Promise.resolve(false)
    }
    this.relations.delete(relationId)
    return Promise.resolve(true)
  }
}

async function expectAppError(promise: Promise<unknown>, code: ErrorCode): Promise<AppError> {
  try {
    await promise
  } catch (error) {
    expect(error).toBeInstanceOf(AppError)
    const appError = error as AppError
    expect(appError.code).toBe(code)
    return appError
  }
  throw new Error(`Expected AppError(${code}) but resolved.`)
}

describe('PersonRelationsService', () => {
  let repository: FakePersonRelationsRepository
  let storage: FakeFileStorage
  let service: PersonRelationsService

  beforeEach(() => {
    repository = new FakePersonRelationsRepository()
    storage = new FakeFileStorage()
    service = new PersonRelationsService(repository, storage)

    repository.seedPerson(ACCOUNT_A, {
      id: PATY_ID,
      fullName: null,
      nickname: 'Paty',
      avatarPath: 'persons/acc-a/paty.jpg',
      linkedUserId: null,
      linkedUser: null,
    })
    repository.seedPerson(ACCOUNT_A, {
      id: ARMANDO_ID,
      fullName: null,
      nickname: null,
      avatarPath: null,
      linkedUserId: 'user-armando',
      linkedUser: {
        displayName: 'Armando Pérez',
        avatarPath: 'users/armando/avatar.png',
      },
    })
    repository.seedPerson(ACCOUNT_A, {
      id: TOBY_ID,
      fullName: null,
      nickname: 'Toby',
      avatarPath: null,
      linkedUserId: null,
      linkedUser: null,
    })
    repository.seedPerson(ACCOUNT_A, {
      id: ROCIO_ID,
      fullName: null,
      nickname: 'Rocío',
      avatarPath: 'persons/acc-a/rocio-custom.webp',
      linkedUserId: 'user-rocio',
      linkedUser: {
        displayName: 'Rocío Gómez',
        avatarPath: 'users/rocio/avatar.png',
      },
    })
    repository.seedPerson(ACCOUNT_A, {
      id: CARLOS_ID,
      fullName: null,
      nickname: 'Carlos',
      avatarPath: null,
      linkedUserId: null,
      linkedUser: null,
    })
    repository.seedPerson(ACCOUNT_B, {
      id: FOREIGN_PERSON_ID,
      fullName: null,
      nickname: 'Ajena',
      avatarPath: null,
      linkedUserId: null,
      linkedUser: null,
    })
  })

  it('creates a relation and presents both sides with inverted kind and swapped forms', async () => {
    const created = await service.create(ACCOUNT_A, PATY_ID, {
      relatedPersonId: ARMANDO_ID,
      kind: 'parent',
      form: 'm',
      inverseForm: 'f',
    })

    expect(created).toEqual({
      relationId: 'rel-0001',
      other: {
        personId: ARMANDO_ID,
        nickname: 'Armando Pérez',
        avatarUrl: `https://storage.test/read/users/armando/avatar.png?ttl=${String(AVATAR_READ_URL_TTL_SECONDS)}`,
        hasAccount: true,
      },
      kind: 'parent',
      form: 'm',
      inverseForm: 'f',
    })

    const fromPaty = await service.list(ACCOUNT_A, PATY_ID)
    expect(fromPaty).toEqual({ items: [created], count: 1 })

    const fromArmando = await service.list(ACCOUNT_A, ARMANDO_ID)
    expect(fromArmando).toEqual({
      items: [
        {
          relationId: 'rel-0001',
          other: {
            personId: PATY_ID,
            nickname: 'Paty',
            avatarUrl: `https://storage.test/read/persons/acc-a/paty.jpg?ttl=${String(AVATAR_READ_URL_TTL_SECONDS)}`,
            hasAccount: false,
          },
          kind: 'child',
          form: 'f',
          inverseForm: 'm',
        },
      ],
      count: 1,
    })
  })

  it('prefers custom person avatar over linked user avatar when signing', async () => {
    const created = await service.create(ACCOUNT_A, PATY_ID, {
      relatedPersonId: ROCIO_ID,
      kind: 'friend',
      form: 'f',
      inverseForm: 'f',
    })

    expect(created.other.avatarUrl).toBe(
      `https://storage.test/read/persons/acc-a/rocio-custom.webp?ttl=${String(AVATAR_READ_URL_TTL_SECONDS)}`,
    )
    expect(created.other.hasAccount).toBe(true)
    expect(created.other.nickname).toBe('Rocío')
  })

  it('sorts relations by catalog order and then display name', async () => {
    await service.create(ACCOUNT_A, PATY_ID, {
      relatedPersonId: TOBY_ID,
      kind: 'pet',
      form: 'n',
      inverseForm: 'f',
    })
    await service.create(ACCOUNT_A, PATY_ID, {
      relatedPersonId: ROCIO_ID,
      kind: 'friend',
      form: 'f',
      inverseForm: 'f',
    })
    await service.create(ACCOUNT_A, CARLOS_ID, {
      relatedPersonId: PATY_ID,
      kind: 'friend',
      form: 'f',
      inverseForm: 'm',
    })
    await service.create(ACCOUNT_A, PATY_ID, {
      relatedPersonId: ARMANDO_ID,
      kind: 'parent',
      form: 'm',
      inverseForm: 'f',
    })

    const result = await service.list(ACCOUNT_A, PATY_ID)

    expect(result.count).toBe(4)
    expect(
      result.items.map((item) => [item.kind, item.other.nickname, item.form, item.inverseForm]),
    ).toEqual([
      ['parent', 'Armando Pérez', 'm', 'f'],
      ['friend', 'Carlos', 'm', 'f'],
      ['friend', 'Rocío', 'f', 'f'],
      ['pet', 'Toby', 'n', 'f'],
    ])
  })

  it('rejects self-relations with VALIDATION_ERROR on body.relatedPersonId', async () => {
    const error = await expectAppError(
      service.create(ACCOUNT_A, PATY_ID, {
        relatedPersonId: PATY_ID,
        kind: 'friend',
        form: 'n',
        inverseForm: 'n',
      }),
      'VALIDATION_ERROR',
    )
    expect(error.status).toBe(400)
    expect(error.details).toEqual({
      fields: [
        {
          field: 'body.relatedPersonId',
          message: 'A person cannot have a relation with themselves.',
        },
      ],
    })
  })

  it('rejects duplicate pair in either direction with PERSON_RELATION_EXISTS and relationId', async () => {
    const first = await service.create(ACCOUNT_A, PATY_ID, {
      relatedPersonId: ARMANDO_ID,
      kind: 'parent',
      form: 'm',
      inverseForm: 'f',
    })

    const sameDirection = await expectAppError(
      service.create(ACCOUNT_A, PATY_ID, {
        relatedPersonId: ARMANDO_ID,
        kind: 'friend',
        form: 'n',
        inverseForm: 'n',
      }),
      'PERSON_RELATION_EXISTS',
    )
    expect(sameDirection.status).toBe(409)
    expect(sameDirection.details).toEqual({ relationId: first.relationId })

    const reverseDirection = await expectAppError(
      service.create(ACCOUNT_A, ARMANDO_ID, {
        relatedPersonId: PATY_ID,
        kind: 'child',
        form: 'f',
        inverseForm: 'm',
      }),
      'PERSON_RELATION_EXISTS',
    )
    expect(reverseDirection.status).toBe(409)
    expect(reverseDirection.details).toEqual({ relationId: first.relationId })
  })

  it('enforces account boundaries with 404 for unknown/foreign personId and 400 for foreign relatedPersonId', async () => {
    await expectAppError(service.list(ACCOUNT_A, FOREIGN_PERSON_ID), 'NOT_FOUND')
    await expectAppError(service.list(ACCOUNT_A, UNKNOWN_ID), 'NOT_FOUND')
    await expectAppError(
      service.create(ACCOUNT_A, FOREIGN_PERSON_ID, {
        relatedPersonId: PATY_ID,
        kind: 'friend',
        form: 'n',
        inverseForm: 'n',
      }),
      'NOT_FOUND',
    )

    const foreignRelatedError = await expectAppError(
      service.create(ACCOUNT_A, PATY_ID, {
        relatedPersonId: FOREIGN_PERSON_ID,
        kind: 'friend',
        form: 'n',
        inverseForm: 'n',
      }),
      'VALIDATION_ERROR',
    )
    expect(foreignRelatedError.status).toBe(400)
    expect(foreignRelatedError.details).toEqual({
      fields: [
        {
          field: 'body.relatedPersonId',
          message: 'The selected person does not belong to your account.',
        },
      ],
    })
  })

  it('updates a relation from either perspective and inverts when edited from the related side', async () => {
    const created = await service.create(ACCOUNT_A, PATY_ID, {
      relatedPersonId: ARMANDO_ID,
      kind: 'parent',
      form: 'm',
      inverseForm: 'f',
    })

    const updatedFromArmando = await service.update(ACCOUNT_A, ARMANDO_ID, created.relationId, {
      kind: 'godchild',
      form: 'f',
      inverseForm: 'm',
    })
    expect(updatedFromArmando).toEqual({
      relationId: created.relationId,
      other: {
        personId: PATY_ID,
        nickname: 'Paty',
        avatarUrl: `https://storage.test/read/persons/acc-a/paty.jpg?ttl=${String(AVATAR_READ_URL_TTL_SECONDS)}`,
        hasAccount: false,
      },
      kind: 'godchild',
      form: 'f',
      inverseForm: 'm',
    })

    const fromPaty = await service.list(ACCOUNT_A, PATY_ID)
    expect(fromPaty.items).toEqual([
      {
        relationId: created.relationId,
        other: {
          personId: ARMANDO_ID,
          nickname: 'Armando Pérez',
          avatarUrl: `https://storage.test/read/users/armando/avatar.png?ttl=${String(AVATAR_READ_URL_TTL_SECONDS)}`,
          hasAccount: true,
        },
        kind: 'godparent',
        form: 'm',
        inverseForm: 'f',
      },
    ])

    const partialFromPaty = await service.update(ACCOUNT_A, PATY_ID, created.relationId, {
      inverseForm: 'n',
    })
    expect(partialFromPaty.kind).toBe('godparent')
    expect(partialFromPaty.form).toBe('m')
    expect(partialFromPaty.inverseForm).toBe('n')
  })

  it('returns NOT_FOUND when updating or deleting a relation outside the account or unrelated to personId', async () => {
    const created = await service.create(ACCOUNT_A, PATY_ID, {
      relatedPersonId: ARMANDO_ID,
      kind: 'parent',
      form: 'm',
      inverseForm: 'f',
    })

    await expectAppError(
      service.update(ACCOUNT_B, PATY_ID, created.relationId, { form: 'n' }),
      'NOT_FOUND',
    )
    await expectAppError(
      service.update(ACCOUNT_A, TOBY_ID, created.relationId, { form: 'n' }),
      'NOT_FOUND',
    )
    await expectAppError(service.remove(ACCOUNT_B, PATY_ID, created.relationId), 'NOT_FOUND')
    await expectAppError(service.remove(ACCOUNT_A, TOBY_ID, created.relationId), 'NOT_FOUND')
  })

  it('deletes a relation from either involved person and fails with NOT_FOUND afterwards', async () => {
    const created = await service.create(ACCOUNT_A, PATY_ID, {
      relatedPersonId: ARMANDO_ID,
      kind: 'parent',
      form: 'm',
      inverseForm: 'f',
    })

    await service.remove(ACCOUNT_A, ARMANDO_ID, created.relationId)

    expect(await service.list(ACCOUNT_A, PATY_ID)).toEqual({ items: [], count: 0 })
    expect(await service.list(ACCOUNT_A, ARMANDO_ID)).toEqual({ items: [], count: 0 })
    await expectAppError(service.remove(ACCOUNT_A, PATY_ID, created.relationId), 'NOT_FOUND')
  })
})

describe('person-relations schemas', () => {
  it('defaults form and inverseForm to n on create and requires at least one field on update', () => {
    const parsedCreate = createPersonRelationBodySchema.parse({
      relatedPersonId: ARMANDO_ID,
      kind: 'boss',
    })
    expect(parsedCreate).toEqual({
      relatedPersonId: ARMANDO_ID,
      kind: 'boss',
      form: 'n',
      inverseForm: 'n',
    })

    expect(updatePersonRelationBodySchema.safeParse({}).success).toBe(false)
    expect(updatePersonRelationBodySchema.safeParse({ form: 'f' }).success).toBe(true)
  })
})
