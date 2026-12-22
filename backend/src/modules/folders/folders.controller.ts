import type {
  CoverMedia,
  CoverUploadUrlInput,
  CoverUploadUrlResult,
  FolderDetail,
  FolderItem,
  FoldersService,
  ListCoverOptionsResult,
  SetFolderCoverInput,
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

  createCoverUploadUrl = (
    userId: string,
    accountId: string,
    folderId: string,
    body: CoverUploadUrlInput,
  ): Promise<CoverUploadUrlResult> =>
    this.service.createCoverUploadUrl(userId, accountId, folderId, body)

  setCover = (
    userId: string,
    accountId: string,
    folderId: string,
    body: SetFolderCoverInput,
  ): Promise<{ readonly cover: CoverMedia | null }> =>
    this.service.setCover(userId, accountId, folderId, body)

  listCoverOptions = (
    userId: string,
    folderId: string,
    query: { readonly cursor?: string | undefined; readonly limit: number },
  ): Promise<ListCoverOptionsResult> => this.service.listCoverOptions(userId, folderId, query)
}
