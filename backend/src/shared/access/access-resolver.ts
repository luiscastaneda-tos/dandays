import type { FolderChainNode, ResolvedAccess } from './access-policy'

export interface FolderBreadcrumbsResult {
  readonly chainRootToLeaf: readonly FolderChainNode[]
  readonly owner: {
    readonly userId: string
    readonly displayName: string
  } | null
}

export interface AccessResolver {
  resolveFolder(userId: string, folderId: string): Promise<ResolvedAccess | null>
  resolveMemory(userId: string, memoryId: string): Promise<ResolvedAccess | null>
  getFolderChainRootToLeaf(folderId: string): Promise<readonly FolderChainNode[]>
  getInheritingSubtreeFolderIds(folderId: string): Promise<readonly string[]>
}
