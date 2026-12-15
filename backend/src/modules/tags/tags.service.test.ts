import { beforeEach, describe, expect, it } from 'vitest'
import { AppError } from '../../shared/errors/app-error'
import type { ErrorCode } from '../../shared/errors/error-catalog'
import type { TagsRepository } from './tags.repository'
import {
  type CreateTagResult,
  type RenameTagResult,
  TagsService,
  type TagSummary,
} from './tags.service'

const ACCOUNT_A = '11111111-1111-4111-8111-111111111111'
const ACCOUNT_B = '22222222-2222-4222-8222-222222222222'

class FakeTagsRepository implements TagsRepository {
  private readonly rows = new Map<string, { accountId: string; tag: TagSummary }>()
  private sequence = 0

  listByAccount(accountId: string): Promise<readonly TagSummary[]> {
    const items = [...this.rows.values()]
      .filter((entry) => entry.accountId === accountId)
      .map((entry) => entry.tag)
      .sort((left, right) => left.name.localeCompare(right.name))
    return Promise.resolve(items)
  }

  create(accountId: string, name: string): Promise<CreateTagResult> {
    const exists = [...this.rows.values()].some(
      (entry) => entry.accountId === accountId && entry.tag.name === name,
    )
    if (exists) {
      return Promise.resolve({ status: 'duplicate' })
    }
    this.sequence += 1
    const tag: TagSummary = { id: `tag-${String(this.sequence)}`, name, personCount: 0 }
    this.rows.set(tag.id, { accountId, tag })
    return Promise.resolve({ status: 'created', tag })
  }

  rename(accountId: string, tagId: string, name: string): Promise<RenameTagResult> {
    const existing = this.rows.get(tagId)
    if (existing?.accountId !== accountId) {
      return Promise.resolve({ status: 'not_found' })
    }
    const duplicate = [...this.rows.values()].some(
      (entry) => entry.accountId === accountId && entry.tag.id !== tagId && entry.tag.name === name,
    )
    if (duplicate) {
      return Promise.resolve({ status: 'duplicate' })
    }
    const updated: TagSummary = { ...existing.tag, name }
    this.rows.set(tagId, { accountId, tag: updated })
    return Promise.resolve({ status: 'updated', tag: updated })
  }

  remove(accountId: string, tagId: string): Promise<boolean> {
    const existing = this.rows.get(tagId)
    if (existing?.accountId !== accountId) {
      return Promise.resolve(false)
    }
    this.rows.delete(tagId)
    return Promise.resolve(true)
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

describe('TagsService', () => {
  let service: TagsService

  beforeEach(() => {
    service = new TagsService(new FakeTagsRepository())
  })

  it('normalizes tag names to lowercase and keeps accounts isolated', async () => {
    const futbol = await service.create(ACCOUNT_A, '  Futbol  ')
    const familia = await service.create(ACCOUNT_A, 'FAMILIA')
    await service.create(ACCOUNT_B, 'futbol')

    expect(futbol.name).toBe('futbol')
    expect(familia.name).toBe('familia')
    expect((await service.list(ACCOUNT_A)).map((tag) => tag.name)).toEqual(['familia', 'futbol'])
    expect((await service.list(ACCOUNT_B)).map((tag) => tag.name)).toEqual(['futbol'])
  })

  it('rejects duplicate tag names in the same account regardless of case', async () => {
    await service.create(ACCOUNT_A, 'familia')

    const error = await expectAppError(
      service.create(ACCOUNT_A, '  Familia '),
      'TAG_ALREADY_EXISTS',
    )
    expect(error.status).toBe(409)
  })

  it('renames a tag and rejects conflicts or tags from another account', async () => {
    const tag = await service.create(ACCOUNT_A, 'amigos')
    await service.create(ACCOUNT_A, 'futbol')

    const renamed = await service.rename(ACCOUNT_A, tag.id, '  Prepa ')
    expect(renamed.name).toBe('prepa')

    await expectAppError(service.rename(ACCOUNT_A, tag.id, 'FUTBOL'), 'TAG_ALREADY_EXISTS')
    await expectAppError(service.rename(ACCOUNT_B, tag.id, 'otra'), 'NOT_FOUND')
  })

  it('deletes an owned tag and rejects unknown or foreign tags', async () => {
    const tag = await service.create(ACCOUNT_A, 'viajes')

    await expectAppError(service.remove(ACCOUNT_B, tag.id), 'NOT_FOUND')
    await service.remove(ACCOUNT_A, tag.id)
    expect(await service.list(ACCOUNT_A)).toEqual([])
    await expectAppError(service.remove(ACCOUNT_A, tag.id), 'NOT_FOUND')
  })
})
