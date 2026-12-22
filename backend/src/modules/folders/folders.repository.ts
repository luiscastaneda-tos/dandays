import type {
  CreateFolderOutcome,
  FolderOwnerSummary,
  RemoveFolderOutcome,
  SetFolderCoverOutcome,
  StoredCoverOption,
  StoredFolderItem,
  UpdateFolderOutcome,
} from './folders.service'

export interface ListFolderChildrenParams {
  readonly accountId: string
  readonly parentId: string | null
  readonly viewerUserId: string
  readonly includeOwnerAccess: boolean
  readonly limit: number
}

export interface CreateFolderParams {
  readonly accountId: string
  readonly name: string
  readonly parentId: string | null
  readonly maxDepth: number
}

export interface UpdateFolderParams {
  readonly accountId: string
  readonly folderId: string
  readonly name?: string | undefined
  readonly parentId?: string | null | undefined
  readonly maxDepth: number
}

export interface SetFolderCoverParams {
  readonly accountId: string
  readonly folderId: string
  readonly mediaId: string | null
  readonly storageKey: string | null
  readonly inheritingFolderIds: readonly string[]
}

export interface ListCoverOptionsParams {
  readonly inheritingFolderIds: readonly string[]
  readonly cursor?: string | undefined
  readonly limit: number
}

export interface StoredListCoverOptionsResult {
  readonly items: readonly StoredCoverOption[]
  readonly nextCursor: string | null
}

export interface FoldersRepository {
  listChildren(params: ListFolderChildrenParams): Promise<readonly StoredFolderItem[]>
  findById(
    folderId: string,
    includeOwnerAccess: boolean,
    viewerUserId?: string,
  ): Promise<StoredFolderItem | null>
  findAccountOwner(accountId: string): Promise<FolderOwnerSummary | null>
  create(params: CreateFolderParams): Promise<CreateFolderOutcome>
  update(params: UpdateFolderParams): Promise<UpdateFolderOutcome>
  remove(accountId: string, folderId: string): Promise<RemoveFolderOutcome>
  setCover(params: SetFolderCoverParams): Promise<SetFolderCoverOutcome>
  listCoverOptions(params: ListCoverOptionsParams): Promise<StoredListCoverOptionsResult>
}
