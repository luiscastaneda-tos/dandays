import { describe, expect, it } from 'vitest'
import {
  expandInheritingFolders,
  summarizeOwnMemoryAccess,
  walkInheritedFolderPeople,
  type FolderInheritanceNode,
  type LinkedContactSummary,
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

describe('summarizeOwnMemoryAccess', () => {
  const folders = [{ id: 'f-1', parentId: null, inheritsAccess: true }]
  const folderById = new Map(folders.map((folder) => [folder.id, folder]))
  const folderPeople = new Map<string, Map<string, StoredGrantPreviewPerson>>([
    ['f-1', new Map([['p-folder', { displayName: 'Mamá', avatarPath: null }]])],
  ])
  const contacts: LinkedContactSummary[] = [
    { id: 'c-1', preview: { displayName: 'Sofía', avatarPath: null } },
    { id: 'c-2', preview: { displayName: 'Diego', avatarPath: null } },
  ]

  it('cuts folder inheritance and leftover grants for only_me and reflects isPublic', () => {
    const result = summarizeOwnMemoryAccess(
      [
        {
          id: 'm-private',
          folderId: 'f-1',
          viewMode: 'only_me',
          uploadMode: 'only_me',
          isPublic: false,
        },
        {
          id: 'm-public',
          folderId: 'f-1',
          viewMode: 'only_me',
          uploadMode: 'only_me',
          isPublic: true,
        },
      ],
      folderById,
      folderPeople,
      [
        {
          memoryId: 'm-private',
          level: 'comment',
          person: {
            id: 'p-1',
            fullName: null,
            nickname: 'Ana',
            avatarPath: null,
            linkedUser: null,
          },
          tag: null,
        },
      ],
      contacts,
    )

    expect(result.get('m-private')).toEqual({ mode: 'private', peopleCount: 0, preview: [] })
    expect(result.get('m-public')).toEqual({ mode: 'shared', peopleCount: 0, preview: [] })
  })

  it('counts linked contacts for contacts viewMode and uploadMode', () => {
    const result = summarizeOwnMemoryAccess(
      [
        {
          id: 'm-view',
          folderId: 'f-1',
          viewMode: 'contacts',
          uploadMode: 'only_me',
          isPublic: false,
        },
        {
          id: 'm-up',
          folderId: 'f-1',
          viewMode: 'contacts',
          uploadMode: 'contacts',
          isPublic: false,
        },
      ],
      folderById,
      folderPeople,
      [],
      contacts,
    )

    expect(result.get('m-view')).toEqual({
      mode: 'shared',
      peopleCount: 2,
      preview: contacts.map((c) => c.preview),
    })
    expect(result.get('m-up')).toEqual({
      mode: 'collab',
      peopleCount: 2,
      preview: contacts.map((c) => c.preview),
    })
  })

  it('uses direct grants only for selected and merges inherited for inherit', () => {
    const result = summarizeOwnMemoryAccess(
      [
        {
          id: 'm-sel',
          folderId: 'f-1',
          viewMode: 'selected',
          uploadMode: 'selected',
          isPublic: false,
        },
        {
          id: 'm-inh',
          folderId: 'f-1',
          viewMode: 'inherit',
          uploadMode: 'only_me',
          isPublic: false,
        },
      ],
      folderById,
      folderPeople,
      [
        {
          memoryId: 'm-sel',
          level: 'contribute',
          person: null,
          tag: {
            persons: [
              {
                person: {
                  id: 'p-tag',
                  fullName: null,
                  nickname: 'Tío',
                  avatarPath: null,
                  linkedUser: null,
                },
              },
            ],
          },
        },
      ],
      contacts,
    )

    expect(result.get('m-sel')).toEqual({
      mode: 'collab',
      peopleCount: 1,
      preview: [{ displayName: 'Tío', avatarPath: null }],
    })
    expect(result.get('m-inh')).toEqual({
      mode: 'inherited',
      peopleCount: 1,
      preview: [{ displayName: 'Mamá', avatarPath: null }],
    })
  })
})
