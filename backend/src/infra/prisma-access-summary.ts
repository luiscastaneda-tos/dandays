export interface StoredGrantPreviewPerson {
  readonly displayName: string
  readonly avatarPath: string | null
}

interface GrantPersonRow {
  readonly id: string
  readonly nickname: string | null
  readonly avatarPath: string | null
  readonly linkedUser: {
    readonly displayName: string
    readonly avatarPath: string | null
  } | null
}

interface GrantWithPeople {
  readonly person: GrantPersonRow | null
  readonly tag: {
    readonly persons: readonly { readonly person: GrantPersonRow }[]
  } | null
}

export interface FolderInheritanceNode {
  readonly id: string
  readonly parentId: string | null
  readonly inheritsAccess: boolean
}

const GRANT_PERSON_SELECT = {
  id: true,
  nickname: true,
  avatarPath: true,
  linkedUser: { select: { displayName: true, avatarPath: true } },
} as const

export const GRANT_PEOPLE_SELECT = {
  person: { select: GRANT_PERSON_SELECT },
  tag: {
    select: {
      persons: {
        select: {
          person: { select: GRANT_PERSON_SELECT },
        },
      },
    },
  },
} as const

function toGrantPreviewPerson(person: GrantPersonRow): StoredGrantPreviewPerson {
  return {
    displayName: person.nickname ?? person.linkedUser?.displayName ?? '',
    avatarPath: person.avatarPath ?? person.linkedUser?.avatarPath ?? null,
  }
}

export function extractGrantPeople(
  grant: GrantWithPeople,
): readonly { readonly id: string; readonly preview: StoredGrantPreviewPerson }[] {
  const rows =
    grant.person !== null ? [grant.person] : (grant.tag?.persons.map((entry) => entry.person) ?? [])
  return rows.map((person) => ({
    id: person.id,
    preview: toGrantPreviewPerson(person),
  }))
}

export function indexFolderGrantPeople(
  grants: readonly (GrantWithPeople & { readonly folderId: string | null })[],
): Map<string, Map<string, StoredGrantPreviewPerson>> {
  const byFolder = new Map<string, Map<string, StoredGrantPreviewPerson>>()
  for (const grant of grants) {
    if (grant.folderId === null) {
      continue
    }
    const bucket = byFolder.get(grant.folderId) ?? new Map<string, StoredGrantPreviewPerson>()
    for (const entry of extractGrantPeople(grant)) {
      bucket.set(entry.id, entry.preview)
    }
    byFolder.set(grant.folderId, bucket)
  }
  return byFolder
}

export function expandInheritingFolders(
  grantedFolderIds: ReadonlySet<string>,
  allFolders: readonly FolderInheritanceNode[],
): Set<string> {
  const accessible = new Set<string>(grantedFolderIds)
  if (grantedFolderIds.size === 0) {
    return accessible
  }
  const childrenByParent = new Map<string, FolderInheritanceNode[]>()
  for (const folder of allFolders) {
    if (folder.parentId !== null) {
      const list = childrenByParent.get(folder.parentId) ?? []
      list.push(folder)
      childrenByParent.set(folder.parentId, list)
    }
  }
  const queue = [...grantedFolderIds]
  let queueIndex = 0
  while (queueIndex < queue.length) {
    const current = queue[queueIndex]
    queueIndex += 1
    if (current === undefined) {
      continue
    }
    for (const child of childrenByParent.get(current) ?? []) {
      if (child.inheritsAccess && !accessible.has(child.id)) {
        accessible.add(child.id)
        queue.push(child.id)
      }
    }
  }
  return accessible
}

export function walkInheritedFolderPeople<T extends FolderInheritanceNode>(
  startFolderId: string | null,
  folderById: ReadonlyMap<string, T>,
  folderPeople: ReadonlyMap<string, ReadonlyMap<string, StoredGrantPreviewPerson>>,
  initialSeen?: ReadonlySet<string>,
): {
  readonly people: Map<string, StoredGrantPreviewPerson>
  readonly firstMatchingFolder: T | null
} {
  const people = new Map<string, StoredGrantPreviewPerson>()
  let firstMatchingFolder: T | null = null
  const seen = new Set<string>(initialSeen ?? [])
  let cursor = startFolderId
  while (cursor !== null && !seen.has(cursor)) {
    seen.add(cursor)
    const folder = folderById.get(cursor)
    if (folder === undefined) {
      break
    }
    const entries = folderPeople.get(folder.id)
    if (entries !== undefined && entries.size > 0) {
      firstMatchingFolder ??= folder
      for (const [personId, preview] of entries) {
        if (!people.has(personId)) {
          people.set(personId, preview)
        }
      }
    }
    if (!folder.inheritsAccess) {
      break
    }
    cursor = folder.parentId
  }
  return { people, firstMatchingFolder }
}
