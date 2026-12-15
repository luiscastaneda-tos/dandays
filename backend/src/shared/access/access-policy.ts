export type AccessRole = 'owner' | 'contribute' | 'comment'

export interface FolderChainNode {
  readonly id: string
  readonly name: string
  readonly parentId: string | null
  readonly inheritsAccess: boolean
}

export interface FolderGrantMatch {
  readonly folderId: string
}

export interface MemoryDirectGrantMatch {
  readonly level: 'comment' | 'contribute'
}

export interface ResolvedAccess {
  readonly role: AccessRole
  readonly accountId: string
  readonly highestAccessibleFolderId: string | null
}

export interface FolderViewerPermissions {
  readonly role: AccessRole
  readonly canEdit: boolean
  readonly canShare: boolean
}

export interface MemoryViewerPermissions {
  readonly role: AccessRole
  readonly canEdit: boolean
  readonly canUpload: boolean
  readonly canDeleteMedia: boolean
  readonly canShare: boolean
  readonly canMention: boolean
}

export function extractInheritingChain(
  leafToRoot: readonly FolderChainNode[],
): readonly FolderChainNode[] {
  const result: FolderChainNode[] = []
  for (const node of leafToRoot) {
    result.push(node)
    if (!node.inheritsAccess) {
      break
    }
  }
  return result
}

export function evaluateFolderAccess(params: {
  readonly accountId: string
  readonly isOwner: boolean
  readonly leafToRootChain: readonly FolderChainNode[]
  readonly matchingFolderGrantIds: ReadonlySet<string>
}): ResolvedAccess | null {
  if (params.isOwner) {
    return {
      role: 'owner',
      accountId: params.accountId,
      highestAccessibleFolderId: params.leafToRootChain.at(-1)?.id ?? null,
    }
  }
  const effectiveChain = extractInheritingChain(params.leafToRootChain)
  let highestFolderId: string | null = null
  for (let index = effectiveChain.length - 1; index >= 0; index -= 1) {
    const node = effectiveChain[index]
    if (node !== undefined && params.matchingFolderGrantIds.has(node.id)) {
      highestFolderId = node.id
      break
    }
  }
  if (highestFolderId === null) {
    return null
  }
  return {
    role: 'comment',
    accountId: params.accountId,
    highestAccessibleFolderId: highestFolderId,
  }
}

export function evaluateMemoryAccess(params: {
  readonly accountId: string
  readonly isOwner: boolean
  readonly leafToRootChain: readonly FolderChainNode[]
  readonly matchingFolderGrantIds: ReadonlySet<string>
  readonly directMemoryGrants: readonly MemoryDirectGrantMatch[]
}): ResolvedAccess | null {
  if (params.isOwner) {
    return {
      role: 'owner',
      accountId: params.accountId,
      highestAccessibleFolderId: params.leafToRootChain.at(-1)?.id ?? null,
    }
  }
  const folderAccess = evaluateFolderAccess({
    accountId: params.accountId,
    isOwner: false,
    leafToRootChain: params.leafToRootChain,
    matchingFolderGrantIds: params.matchingFolderGrantIds,
  })
  const hasContribute = params.directMemoryGrants.some((grant) => grant.level === 'contribute')
  const hasDirectComment = params.directMemoryGrants.length > 0
  if (hasContribute) {
    return {
      role: 'contribute',
      accountId: params.accountId,
      highestAccessibleFolderId: folderAccess?.highestAccessibleFolderId ?? null,
    }
  }
  if (folderAccess !== null) {
    return folderAccess
  }
  if (hasDirectComment) {
    return {
      role: 'comment',
      accountId: params.accountId,
      highestAccessibleFolderId: null,
    }
  }
  return null
}

export function viewerPermissionsForFolder(role: AccessRole): FolderViewerPermissions {
  const isOwner = role === 'owner'
  return {
    role,
    canEdit: isOwner,
    canShare: isOwner,
  }
}

export function viewerPermissionsForMemory(role: AccessRole): MemoryViewerPermissions {
  const isOwner = role === 'owner'
  return {
    role,
    canEdit: isOwner,
    canUpload: isOwner || role === 'contribute',
    canDeleteMedia: isOwner,
    canShare: isOwner,
    canMention: isOwner,
  }
}
