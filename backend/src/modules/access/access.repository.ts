import type {
  FolderGrantInput,
  MemoryGrantInput,
  StoredFolderAccess,
  StoredMemoryAccess,
  UpdateAccessOutcome,
} from './access.service'

export interface AccessRepository {
  getFolderAccess(accountId: string, folderId: string): Promise<StoredFolderAccess | null>
  replaceFolderAccess(input: {
    readonly accountId: string
    readonly actorUserId: string
    readonly folderId: string
    readonly inheritsAccess: boolean
    readonly grants: readonly FolderGrantInput[]
  }): Promise<UpdateAccessOutcome<StoredFolderAccess>>
  getMemoryAccess(accountId: string, memoryId: string): Promise<StoredMemoryAccess | null>
  replaceMemoryAccess(input: {
    readonly accountId: string
    readonly actorUserId: string
    readonly memoryId: string
    readonly grants: readonly MemoryGrantInput[]
  }): Promise<UpdateAccessOutcome<StoredMemoryAccess>>
}
