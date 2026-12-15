import { describe, expect, it } from 'vitest'
import {
  expandInheritingFolders,
  walkInheritedFolderPeople,
  type FolderInheritanceNode,
  type StoredGrantPreviewPerson,
} from './prisma-access-summary'

describe('expandInheritingFolders', () => {
  it('propagates access to inheriting descendants and stops at inheritsAccess=false', () => {
    const folders: FolderInheritanceNode[] = [
      { id: 'root', parentId: null, inheritsAccess: true },
      { id: 'child-open', parentId: 'root', inheritsAccess: true },
      { id: 'grandchild', parentId: 'child-open', inheritsAccess: true },
      { id: 'child-private', parentId: 'root', inheritsAccess: false },
      { id: 'under-private', parentId: 'child-private', inheritsAccess: true },
    ]

    const result = expandInheritingFolders(new Set(['root']), folders)

    expect([...result].sort()).toEqual(['child-open', 'grandchild', 'root'])
  })
})

describe('walkInheritedFolderPeople', () => {
  it('collects ancestor people in nearest-first order and stops when inheritsAccess is false', () => {
    const folders = [
      { id: 'root', name: 'Raiz', parentId: null, inheritsAccess: true },
      { id: 'mid', name: 'Familia', parentId: 'root', inheritsAccess: false },
      { id: 'leaf', name: 'Navidad', parentId: 'mid', inheritsAccess: true },
    ]
    const folderById = new Map(folders.map((folder) => [folder.id, folder]))
    const folderPeople = new Map<string, Map<string, StoredGrantPreviewPerson>>([
      ['root', new Map([['p-root', { displayName: 'Ana Ruiz', avatarPath: null }]])],
      ['mid', new Map([['p-mid', { displayName: 'Diego', avatarPath: 'a.jpg' }]])],
    ])

    const result = walkInheritedFolderPeople('leaf', folderById, folderPeople)

    expect(result.firstMatchingFolder?.id).toBe('mid')
    expect([...result.people.keys()]).toEqual(['p-mid'])
  })
})
