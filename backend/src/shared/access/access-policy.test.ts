import { describe, expect, it } from 'vitest'
import {
  evaluateFolderAccess,
  evaluateMemoryAccess,
  extractInheritingChain,
  viewerPermissionsForFolder,
  viewerPermissionsForMemory,
  type FolderChainNode,
} from './access-policy'

const ACCOUNT_ID = 'acc-1'

const ROOT: FolderChainNode = {
  id: 'f-root',
  name: 'Familia',
  parentId: null,
  inheritsAccess: true,
}

const CHILD_INHERITING: FolderChainNode = {
  id: 'f-child',
  name: 'Cumpleaños',
  parentId: 'f-root',
  inheritsAccess: true,
}

const CHILD_BLOCKED: FolderChainNode = {
  id: 'f-private',
  name: 'Privado',
  parentId: 'f-root',
  inheritsAccess: false,
}

const GRANDCHILD: FolderChainNode = {
  id: 'f-grand',
  name: '2025',
  parentId: 'f-private',
  inheritsAccess: true,
}

describe('access-policy', () => {
  it('cuts ancestor inheritance immediately after the first folder with inheritsAccess=false', () => {
    const chain = extractInheritingChain([GRANDCHILD, CHILD_BLOCKED, ROOT])
    expect(chain.map((node) => node.id)).toEqual(['f-grand', 'f-private'])
  })

  it('grants inherited comment access from root when all folders inherit', () => {
    const access = evaluateFolderAccess({
      accountId: ACCOUNT_ID,
      isOwner: false,
      leafToRootChain: [CHILD_INHERITING, ROOT],
      matchingFolderGrantIds: new Set(['f-root']),
    })

    expect(access).toEqual({
      role: 'comment',
      accountId: ACCOUNT_ID,
      highestAccessibleFolderId: 'f-root',
    })
  })

  it('blocks access from parent above a folder with inheritsAccess=false, but honors grants on that folder itself', () => {
    const blocked = evaluateFolderAccess({
      accountId: ACCOUNT_ID,
      isOwner: false,
      leafToRootChain: [GRANDCHILD, CHILD_BLOCKED, ROOT],
      matchingFolderGrantIds: new Set(['f-root']),
    })
    expect(blocked).toBeNull()

    const directOnCutoff = evaluateFolderAccess({
      accountId: ACCOUNT_ID,
      isOwner: false,
      leafToRootChain: [GRANDCHILD, CHILD_BLOCKED, ROOT],
      matchingFolderGrantIds: new Set(['f-private']),
    })
    expect(directOnCutoff).toEqual({
      role: 'comment',
      accountId: ACCOUNT_ID,
      highestAccessibleFolderId: 'f-private',
    })
  })

  it('elevates role to contribute when a direct contribute grant exists on the memory', () => {
    const access = evaluateMemoryAccess({
      accountId: ACCOUNT_ID,
      isOwner: false,
      leafToRootChain: [CHILD_INHERITING, ROOT],
      matchingFolderGrantIds: new Set(['f-root']),
      directMemoryGrants: [{ level: 'contribute' }],
    })

    expect(access).toEqual({
      role: 'contribute',
      accountId: ACCOUNT_ID,
      highestAccessibleFolderId: 'f-root',
    })
    expect(viewerPermissionsForMemory('contribute')).toEqual({
      role: 'contribute',
      canEdit: false,
      canUpload: true,
      canDeleteMedia: false,
      canShare: false,
      canMention: false,
    })
  })

  it('allows direct memory access even without folder access and hides ancestor folders', () => {
    const access = evaluateMemoryAccess({
      accountId: ACCOUNT_ID,
      isOwner: false,
      leafToRootChain: [CHILD_INHERITING, ROOT],
      matchingFolderGrantIds: new Set(),
      directMemoryGrants: [{ level: 'comment' }],
    })

    expect(access).toEqual({
      role: 'comment',
      accountId: ACCOUNT_ID,
      highestAccessibleFolderId: null,
    })
    expect(viewerPermissionsForFolder('comment')).toEqual({
      role: 'comment',
      canEdit: false,
      canShare: false,
    })
    expect(viewerPermissionsForFolder('owner')).toEqual({
      role: 'owner',
      canEdit: true,
      canShare: true,
    })
  })
})
