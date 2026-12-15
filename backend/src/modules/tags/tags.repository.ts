import type { CreateTagResult, RenameTagResult, TagSummary } from './tags.service'

export interface TagsRepository {
  listByAccount(accountId: string): Promise<readonly TagSummary[]>
  create(accountId: string, name: string): Promise<CreateTagResult>
  rename(accountId: string, tagId: string, name: string): Promise<RenameTagResult>
  remove(accountId: string, tagId: string): Promise<boolean>
}
