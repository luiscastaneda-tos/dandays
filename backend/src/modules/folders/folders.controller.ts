import type {
  CoverMedia,
  FolderDetail,
  FolderItem,
  FoldersService,
  ListCoverOptionsResult,
} from './folders.service'

export class FoldersController {
  constructor(private readonly service: FoldersService) {}

  list = async (
    userId: string,
    accountId: string,
    parentId?: string,
  ): Promise<{ readonly items: readonly FolderItem[] }> => ({
    items: await this.service.list(userId, accountId, parentId),
  })

  getById = (userId: string, viewerAccountId: string, folderId: string): Promise<FolderDetail> =>
    this.service.getById(userId, viewerAccountId, folderId)

  create = (
    accountId: string,
    body: { readonly name: string; readonly parentId?: string | null | undefined },
  ): Promise<FolderItem> =>
    this.service.create(accountId, { name: body.name, parentId: body.parentId ?? null })

  update = (
    userId: string,
    accountId: string,
    folderId: string,
    body: { readonly name?: string | undefined; readonly parentId?: string | null | undefined },
  ): Promise<FolderItem> => this.service.update(userId, accountId, folderId, body)

  remove = (userId: string, accountId: string, folderId: string): Promise<void> =>
    this.service.remove(userId, accountId, folderId)

  setCover = (
    userId: string,
    accountId: string,
    folderId: string,
    mediaId: string | null,
  ): Promise<{ readonly cover: CoverMedia | null }> =>
    this.service.setCover(userId, accountId, folderId, mediaId)

  listCoverOptions = (
    userId: string,
    folderId: string,
    query: { readonly cursor?: string | undefined; readonly limit: number },
  ): Promise<ListCoverOptionsResult> => this.service.listCoverOptions(userId, folderId, query)
}
