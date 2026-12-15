import type { TagSummary, TagsService } from './tags.service'

export interface TagBody {
  readonly name: string
}

export class TagsController {
  constructor(private readonly service: TagsService) {}

  list = async (accountId: string): Promise<{ items: readonly TagSummary[] }> => ({
    items: await this.service.list(accountId),
  })

  create = (accountId: string, body: TagBody): Promise<TagSummary> =>
    this.service.create(accountId, body.name)

  rename = (accountId: string, tagId: string, body: TagBody): Promise<TagSummary> =>
    this.service.rename(accountId, tagId, body.name)

  remove = (accountId: string, tagId: string): Promise<void> =>
    this.service.remove(accountId, tagId)
}
