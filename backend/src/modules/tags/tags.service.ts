import { AppError } from '../../shared/errors/app-error'
import type { TagsRepository } from './tags.repository'

export const TAG_NAME_MAX_LENGTH = 30

export interface TagSummary {
  readonly id: string
  readonly name: string
  readonly personCount: number
}

export type CreateTagResult =
  { readonly status: 'created'; readonly tag: TagSummary } | { readonly status: 'duplicate' }

export type RenameTagResult =
  | { readonly status: 'updated'; readonly tag: TagSummary }
  | { readonly status: 'not_found' }
  | { readonly status: 'duplicate' }

export function normalizeTagName(value: string): string {
  return value.trim().toLowerCase()
}

export class TagsService {
  constructor(private readonly repository: TagsRepository) {}

  async list(accountId: string): Promise<readonly TagSummary[]> {
    return await this.repository.listByAccount(accountId)
  }

  async create(accountId: string, rawName: string): Promise<TagSummary> {
    const name = normalizeTagName(rawName)
    const result = await this.repository.create(accountId, name)
    switch (result.status) {
      case 'created':
        return result.tag
      case 'duplicate':
        throw new AppError('TAG_ALREADY_EXISTS', { name })
    }
  }

  async rename(accountId: string, tagId: string, rawName: string): Promise<TagSummary> {
    const name = normalizeTagName(rawName)
    const result = await this.repository.rename(accountId, tagId, name)
    switch (result.status) {
      case 'updated':
        return result.tag
      case 'not_found':
        throw new AppError('NOT_FOUND', { resource: 'tag' })
      case 'duplicate':
        throw new AppError('TAG_ALREADY_EXISTS', { name })
    }
  }

  async remove(accountId: string, tagId: string): Promise<void> {
    const deleted = await this.repository.remove(accountId, tagId)
    if (!deleted) {
      throw new AppError('NOT_FOUND', { resource: 'tag' })
    }
  }
}
