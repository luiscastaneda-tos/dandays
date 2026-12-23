import { randomBytes } from 'node:crypto'
import type { Prisma, PrismaClient } from '../../../generated/prisma/client'
import type { AccessRepository } from '../access.repository'
import type {
  FolderGrantInput,
  MemoryGrantInput,
  MemoryUploadMode,
  MemoryViewMode,
  StoredDirectGrant,
  StoredFolderAccess,
  StoredGrantTarget,
  StoredInheritedGrant,
  StoredInheritedPreviewPerson,
  StoredMemoryAccess,
  StoredMemoryGrantItem,
  UpdateAccessOutcome,
} from '../access.service'

type PrismaExecutor = PrismaClient | Prisma.TransactionClient

interface FolderNodeRow {
  readonly id: string
  readonly name: string
  readonly parentId: string | null
  readonly inheritsAccess: boolean
}

interface GrantPersonDetail {
  readonly id: string
  readonly fullName: string | null
  readonly nickname: string | null
  readonly avatarPath: string | null
  readonly linkedUserId: string | null
  readonly linkedUser: { readonly displayName: string; readonly avatarPath: string | null } | null
}

interface GrantRow {
  readonly folderId: string | null
  readonly memoryId: string | null
  readonly level: 'comment' | 'contribute'
  readonly person: GrantPersonDetail | null
  readonly tag: {
    readonly id: string
    readonly name: string
    readonly persons: readonly {
      readonly person: GrantPersonDetail
    }[]
  } | null
}

const GRANT_PERSON_SELECT = {
  id: true,
  fullName: true,
  nickname: true,
  avatarPath: true,
  linkedUserId: true,
  linkedUser: { select: { displayName: true, avatarPath: true } },
} as const

const GRANT_SELECT = {
  folderId: true,
  memoryId: true,
  level: true,
  person: { select: GRANT_PERSON_SELECT },
  tag: {
    select: {
      id: true,
      name: true,
      persons: {
        select: { person: { select: GRANT_PERSON_SELECT } },
      },
    },
  },
} as const

function toStoredTarget(row: GrantRow): StoredGrantTarget | null {
  if (row.person !== null) {
    return {
      type: 'person',
      id: row.person.id,
      displayName:
        row.person.nickname ?? row.person.fullName ?? row.person.linkedUser?.displayName ?? '',
      avatarPath: row.person.avatarPath ?? row.person.linkedUser?.avatarPath ?? null,
      linked: row.person.linkedUserId !== null,
    }
  }
  if (row.tag !== null) {
    const linkedCount = row.tag.persons.filter((entry) => entry.person.linkedUserId !== null).length
    return {
      type: 'tag',
      id: row.tag.id,
      name: row.tag.name,
      personCount: row.tag.persons.length,
      linkedCount,
    }
  }
  return null
}

function toInheritedPreviewPerson(person: GrantPersonDetail): StoredInheritedPreviewPerson {
  return {
    type: 'person',
    id: person.id,
    displayName: person.nickname ?? person.fullName ?? person.linkedUser?.displayName ?? '',
    avatarPath: person.avatarPath ?? person.linkedUser?.avatarPath ?? null,
    linked: person.linkedUserId !== null,
  }
}

function buildFolderPath(folderId: string, byId: ReadonlyMap<string, FolderNodeRow>): string {
  const names: string[] = []
  let cursor: string | null = folderId
  const visited = new Set<string>()
  while (cursor !== null && !visited.has(cursor)) {
    visited.add(cursor)
    const node = byId.get(cursor)
    if (node === undefined) {
      break
    }
    names.unshift(node.name)
    cursor = node.parentId
  }
  return names.join(' › ')
}

function collectAncestorFolders(
  startFolderId: string | null,
  byId: ReadonlyMap<string, FolderNodeRow>,
  startInherits: boolean,
): FolderNodeRow[] {
  if (!startInherits || startFolderId === null) {
    return []
  }
  const chain: FolderNodeRow[] = []
  const visited = new Set<string>()
  let cursor: string | null = startFolderId
  while (cursor !== null && !visited.has(cursor)) {
    visited.add(cursor)
    const node = byId.get(cursor)
    if (node === undefined) {
      break
    }
    chain.push(node)
    if (!node.inheritsAccess) {
      break
    }
    cursor = node.parentId
  }
  return chain
}

function collectEffectiveUserLevels(
  grants: readonly GrantRow[],
  excludeUserId: string,
): Map<string, 'comment' | 'contribute'> {
  const levels = new Map<string, 'comment' | 'contribute'>()
  const upgrade = (userId: string, level: 'comment' | 'contribute') => {
    if (userId === excludeUserId) {
      return
    }
    const current = levels.get(userId)
    if (current === undefined || (current === 'comment' && level === 'contribute')) {
      levels.set(userId, level)
    }
  }
  for (const grant of grants) {
    if (grant.person?.linkedUserId !== null && grant.person?.linkedUserId !== undefined) {
      upgrade(grant.person.linkedUserId, grant.level)
    } else if (grant.tag !== null) {
      for (const entry of grant.tag.persons) {
        if (entry.person.linkedUserId !== null) {
          upgrade(entry.person.linkedUserId, grant.level)
        }
      }
    }
  }
  return levels
}

function upgradeUserLevel(
  levels: Map<string, 'comment' | 'contribute'>,
  userId: string,
  level: 'comment' | 'contribute',
  ownerUserIds: ReadonlySet<string>,
): void {
  if (ownerUserIds.has(userId)) {
    return
  }
  const current = levels.get(userId)
  if (current === undefined || (current === 'comment' && level === 'contribute')) {
    levels.set(userId, level)
  }
}

function addGrantUserLevels(
  grant: GrantRow,
  level: 'comment' | 'contribute',
  ownerUserIds: ReadonlySet<string>,
  levels: Map<string, 'comment' | 'contribute'>,
): void {
  if (grant.person?.linkedUserId !== null && grant.person?.linkedUserId !== undefined) {
    upgradeUserLevel(levels, grant.person.linkedUserId, level, ownerUserIds)
  } else if (grant.tag !== null) {
    for (const entry of grant.tag.persons) {
      if (entry.person.linkedUserId !== null) {
        upgradeUserLevel(levels, entry.person.linkedUserId, level, ownerUserIds)
      }
    }
  }
}

function computeMemoryUserLevels(params: {
  readonly viewMode: MemoryViewMode
  readonly uploadMode: MemoryUploadMode
  readonly memoryGrants: readonly GrantRow[]
  readonly folderGrants: readonly GrantRow[]
  readonly contactUserIds: ReadonlySet<string>
  readonly ownerUserIds: ReadonlySet<string>
  readonly includeContacts: boolean
}): Map<string, 'comment' | 'contribute'> {
  const levels = new Map<string, 'comment' | 'contribute'>()
  if (params.uploadMode === 'contacts') {
    if (params.includeContacts) {
      for (const userId of params.contactUserIds) {
        upgradeUserLevel(levels, userId, 'contribute', params.ownerUserIds)
      }
    }
  } else if (params.uploadMode === 'selected') {
    for (const grant of params.memoryGrants) {
      if (grant.level === 'contribute') {
        addGrantUserLevels(grant, 'contribute', params.ownerUserIds, levels)
      }
    }
  }

  if (params.viewMode === 'contacts') {
    if (params.includeContacts) {
      for (const userId of params.contactUserIds) {
        upgradeUserLevel(levels, userId, 'comment', params.ownerUserIds)
      }
    }
  } else if (params.viewMode === 'selected') {
    for (const grant of params.memoryGrants) {
      addGrantUserLevels(grant, 'comment', params.ownerUserIds, levels)
    }
  } else if (params.viewMode === 'inherit') {
    for (const grant of [...params.folderGrants, ...params.memoryGrants]) {
      addGrantUserLevels(grant, 'comment', params.ownerUserIds, levels)
    }
  }
  return levels
}

async function validateTargetsBelongToAccount(
  db: PrismaExecutor,
  accountId: string,
  grants: readonly (FolderGrantInput | MemoryGrantInput)[],
): Promise<boolean> {
  const personIds = [
    ...new Set(grants.flatMap((grant) => (grant.personId !== undefined ? [grant.personId] : []))),
  ]
  const tagIds = [
    ...new Set(grants.flatMap((grant) => (grant.tagId !== undefined ? [grant.tagId] : []))),
  ]
  const [validPersons, validTags] = await Promise.all([
    personIds.length === 0
      ? Promise.resolve(0)
      : db.person.count({ where: { accountId, id: { in: personIds } } }),
    tagIds.length === 0
      ? Promise.resolve(0)
      : db.tag.count({ where: { accountId, id: { in: tagIds } } }),
  ])
  return validPersons === personIds.length && validTags === tagIds.length
}

export class PrismaAccessRepository implements AccessRepository {
  constructor(private readonly prisma: PrismaClient) {}

  async getFolderAccess(accountId: string, folderId: string): Promise<StoredFolderAccess | null> {
    return await this.loadFolderAccess(this.prisma, accountId, folderId)
  }

  async replaceFolderAccess(input: {
    readonly accountId: string
    readonly actorUserId: string
    readonly folderId: string
    readonly inheritsAccess: boolean
    readonly grants: readonly FolderGrantInput[]
  }): Promise<UpdateAccessOutcome<StoredFolderAccess>> {
    return await this.prisma.$transaction(
      async (tx): Promise<UpdateAccessOutcome<StoredFolderAccess>> => {
        const allFolders = await tx.folder.findMany({
          where: { accountId: input.accountId },
          select: { id: true, name: true, parentId: true, inheritsAccess: true },
        })
        const byId = new Map(allFolders.map((folder) => [folder.id, folder]))
        const folder = byId.get(input.folderId)
        if (folder === undefined) {
          return { status: 'not_found' }
        }
        const targetsValid = await validateTargetsBelongToAccount(tx, input.accountId, input.grants)
        if (!targetsValid) {
          return { status: 'invalid_targets' }
        }

        const beforeAncestors = collectAncestorFolders(folder.parentId, byId, folder.inheritsAccess)
        const beforeFolderIds = [folder.id, ...beforeAncestors.map((item) => item.id)]
        const beforeGrants = await tx.accessGrant.findMany({
          where: { accountId: input.accountId, folderId: { in: beforeFolderIds } },
          select: GRANT_SELECT,
        })
        const beforeUsers = collectEffectiveUserLevels(beforeGrants, input.actorUserId)

        await tx.folder.update({
          where: { id_accountId: { id: folder.id, accountId: input.accountId } },
          data: { inheritsAccess: input.inheritsAccess },
        })
        await tx.accessGrant.deleteMany({
          where: { accountId: input.accountId, folderId: folder.id },
        })
        if (input.grants.length > 0) {
          await tx.accessGrant.createMany({
            data: input.grants.map((grant) => ({
              accountId: input.accountId,
              folderId: folder.id,
              personId: grant.personId ?? null,
              tagId: grant.tagId ?? null,
              level: 'comment',
              grantedByUserId: input.actorUserId,
            })),
          })
        }

        const afterAncestors = collectAncestorFolders(folder.parentId, byId, input.inheritsAccess)
        const afterFolderIds = [folder.id, ...afterAncestors.map((item) => item.id)]
        const afterGrants = await tx.accessGrant.findMany({
          where: { accountId: input.accountId, folderId: { in: afterFolderIds } },
          select: GRANT_SELECT,
        })
        const afterUsers = collectEffectiveUserLevels(afterGrants, input.actorUserId)

        const newlySharedUserIds: string[] = []
        for (const userId of afterUsers.keys()) {
          if (!beforeUsers.has(userId)) {
            newlySharedUserIds.push(userId)
          }
        }

        const data = await this.loadFolderAccess(tx, input.accountId, folder.id)
        if (data === null) {
          return { status: 'not_found' }
        }
        return {
          status: 'updated',
          data,
          newlySharedUserIds,
          newlyCollabUserIds: [],
        }
      },
    )
  }

  async getMemoryAccess(accountId: string, memoryId: string): Promise<StoredMemoryAccess | null> {
    return await this.loadMemoryAccess(this.prisma, accountId, memoryId)
  }

  async replaceMemoryAccess(input: {
    readonly accountId: string
    readonly actorUserId: string
    readonly memoryId: string
    readonly viewMode: MemoryViewMode
    readonly uploadMode: MemoryUploadMode
    readonly grants: readonly MemoryGrantInput[]
    readonly isPublic: boolean
  }): Promise<UpdateAccessOutcome<StoredMemoryAccess>> {
    return await this.prisma.$transaction(
      async (tx): Promise<UpdateAccessOutcome<StoredMemoryAccess>> => {
        const memory = await tx.memory.findUnique({
          where: { id_accountId: { id: input.memoryId, accountId: input.accountId } },
          select: { id: true, folderId: true, viewMode: true, uploadMode: true },
        })
        if (memory === null) {
          return { status: 'not_found' }
        }
        const targetsValid = await validateTargetsBelongToAccount(tx, input.accountId, input.grants)
        if (!targetsValid) {
          return { status: 'invalid_targets' }
        }
        const [allFolders, linkedPersons, ownerMembers] = await Promise.all([
          tx.folder.findMany({
            where: { accountId: input.accountId },
            select: { id: true, name: true, parentId: true, inheritsAccess: true },
          }),
          tx.person.findMany({
            where: { accountId: input.accountId, linkedUserId: { not: null } },
            select: { linkedUserId: true },
          }),
          tx.accountMember.findMany({
            where: { accountId: input.accountId, role: 'owner' },
            select: { userId: true },
          }),
        ])
        const ownerUserIds = new Set<string>([
          input.actorUserId,
          ...ownerMembers.map((member) => member.userId),
        ])
        const contactUserIds = new Set(
          linkedPersons.flatMap((person) =>
            person.linkedUserId !== null && !ownerUserIds.has(person.linkedUserId)
              ? [person.linkedUserId]
              : [],
          ),
        )
        const byId = new Map(allFolders.map((folder) => [folder.id, folder]))
        const ancestorFolders = collectAncestorFolders(memory.folderId, byId, true)
        const ancestorIds = ancestorFolders.map((item) => item.id)

        const beforeGrants = await tx.accessGrant.findMany({
          where: {
            accountId: input.accountId,
            OR: [
              { memoryId: memory.id },
              ...(ancestorIds.length > 0 ? [{ folderId: { in: ancestorIds } }] : []),
            ],
          },
          select: GRANT_SELECT,
        })
        const beforeUsers = computeMemoryUserLevels({
          viewMode: memory.viewMode,
          uploadMode: memory.uploadMode,
          memoryGrants: beforeGrants.filter((grant) => grant.memoryId === memory.id),
          folderGrants: beforeGrants.filter((grant) => grant.folderId !== null),
          contactUserIds,
          ownerUserIds,
          includeContacts: true,
        })

        await tx.memory.update({
          where: { id_accountId: { id: memory.id, accountId: input.accountId } },
          data: { viewMode: input.viewMode, uploadMode: input.uploadMode },
        })
        await tx.accessGrant.deleteMany({
          where: { accountId: input.accountId, memoryId: memory.id },
        })
        if (input.grants.length > 0) {
          await tx.accessGrant.createMany({
            data: input.grants.map((grant) => ({
              accountId: input.accountId,
              memoryId: memory.id,
              personId: grant.personId ?? null,
              tagId: grant.tagId ?? null,
              level: grant.level,
              grantedByUserId: input.actorUserId,
            })),
          })
        }

        await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`memory-public-link:${memory.id}`}))`
        if (input.isPublic) {
          const existingLink = await tx.memoryPublicLink.findFirst({
            where: { memoryId: memory.id, revokedAt: null },
            select: { id: true },
          })
          if (existingLink === null) {
            await tx.memoryPublicLink.create({
              data: {
                memoryId: memory.id,
                createdByUserId: input.actorUserId,
                accessMode: 'view_only',
                token: randomBytes(16).toString('base64url'),
              },
            })
          }
        } else {
          await tx.memoryPublicLink.updateMany({
            where: { memoryId: memory.id, revokedAt: null },
            data: { revokedAt: new Date() },
          })
        }

        const afterGrants = await tx.accessGrant.findMany({
          where: {
            accountId: input.accountId,
            OR: [
              { memoryId: memory.id },
              ...(ancestorIds.length > 0 ? [{ folderId: { in: ancestorIds } }] : []),
            ],
          },
          select: GRANT_SELECT,
        })
        const afterSpecificUsers = computeMemoryUserLevels({
          viewMode: input.viewMode,
          uploadMode: input.uploadMode,
          memoryGrants: afterGrants.filter((grant) => grant.memoryId === memory.id),
          folderGrants: afterGrants.filter((grant) => grant.folderId !== null),
          contactUserIds,
          ownerUserIds,
          includeContacts: false,
        })

        const newlySharedUserIds: string[] = []
        const newlyCollabUserIds: string[] = []
        for (const [userId, afterLevel] of afterSpecificUsers.entries()) {
          const beforeLevel = beforeUsers.get(userId)
          if (afterLevel === 'contribute' && beforeLevel !== 'contribute') {
            newlyCollabUserIds.push(userId)
          } else if (afterLevel === 'comment' && beforeLevel === undefined) {
            newlySharedUserIds.push(userId)
          }
        }

        const data = await this.loadMemoryAccess(tx, input.accountId, memory.id)
        if (data === null) {
          return { status: 'not_found' }
        }
        return {
          status: 'updated',
          data,
          newlySharedUserIds,
          newlyCollabUserIds,
        }
      },
    )
  }

  private async loadFolderAccess(
    db: PrismaExecutor,
    accountId: string,
    folderId: string,
  ): Promise<StoredFolderAccess | null> {
    const allFolders = await db.folder.findMany({
      where: { accountId },
      select: { id: true, name: true, parentId: true, inheritsAccess: true },
    })
    const byId = new Map(allFolders.map((folder) => [folder.id, folder]))
    const folder = byId.get(folderId)
    if (folder === undefined) {
      return null
    }
    const parentNode = folder.parentId === null ? undefined : byId.get(folder.parentId)
    const ancestors = collectAncestorFolders(folder.parentId, byId, folder.inheritsAccess)
    const folderIds = [folder.id, ...ancestors.map((item) => item.id)]
    const rows = await db.accessGrant.findMany({
      where: { accountId, folderId: { in: folderIds } },
      orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
      select: GRANT_SELECT,
    })

    const direct: StoredDirectGrant[] = []
    const inherited: StoredInheritedGrant[] = []
    for (const row of rows) {
      const target = toStoredTarget(row)
      if (target === null) {
        continue
      }
      if (row.folderId === folder.id) {
        direct.push({ target, level: 'comment' })
      } else if (row.folderId !== null) {
        const source = byId.get(row.folderId)
        if (source !== undefined) {
          inherited.push({
            fromFolder: { id: source.id, name: source.name },
            target,
            level: 'comment',
          })
        }
      }
    }

    return {
      inheritsAccess: folder.inheritsAccess,
      parent: parentNode === undefined ? null : { id: parentNode.id, name: parentNode.name },
      direct,
      inherited,
    }
  }

  private async loadMemoryAccess(
    db: PrismaExecutor,
    accountId: string,
    memoryId: string,
  ): Promise<StoredMemoryAccess | null> {
    const memory = await db.memory.findUnique({
      where: { id_accountId: { id: memoryId, accountId } },
      select: {
        id: true,
        folderId: true,
        viewMode: true,
        uploadMode: true,
        publicLinks: {
          where: { revokedAt: null },
          orderBy: { createdAt: 'desc' },
          take: 1,
          select: { id: true, token: true, accessMode: true, createdAt: true },
        },
      },
    })
    if (memory === null) {
      return null
    }
    const [allFolders, linkedPersons, ownerMembers] = await Promise.all([
      db.folder.findMany({
        where: { accountId },
        select: { id: true, name: true, parentId: true, inheritsAccess: true },
      }),
      db.person.findMany({
        where: { accountId, linkedUserId: { not: null } },
        select: { linkedUserId: true },
      }),
      db.accountMember.findMany({
        where: { accountId, role: 'owner' },
        select: { userId: true },
      }),
    ])
    const ownerUserIds = new Set(ownerMembers.map((member) => member.userId))
    const contactUserIds = new Set(
      linkedPersons.flatMap((person) =>
        person.linkedUserId !== null && !ownerUserIds.has(person.linkedUserId)
          ? [person.linkedUserId]
          : [],
      ),
    )
    const byId = new Map(allFolders.map((folder) => [folder.id, folder]))
    const parentFolder = byId.get(memory.folderId)
    if (parentFolder === undefined) {
      return null
    }
    const ancestorFolders = collectAncestorFolders(memory.folderId, byId, true)
    const ancestorIds = ancestorFolders.map((item) => item.id)
    const rows = await db.accessGrant.findMany({
      where: {
        accountId,
        OR: [
          { memoryId: memory.id },
          ...(ancestorIds.length > 0 ? [{ folderId: { in: ancestorIds } }] : []),
        ],
      },
      orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
      select: GRANT_SELECT,
    })

    const memoryGrants: GrantRow[] = []
    const folderGrants: GrantRow[] = []
    const folderGrantsByFolderId = new Map<string, GrantRow[]>()
    const viewGrants: StoredMemoryGrantItem[] = []
    const uploadGrants: StoredMemoryGrantItem[] = []

    for (const row of rows) {
      if (row.memoryId === memory.id) {
        memoryGrants.push(row)
        const target = toStoredTarget(row)
        if (target === null) {
          continue
        }
        if (row.level === 'contribute') {
          uploadGrants.push({ target })
        } else {
          viewGrants.push({ target })
        }
      } else if (row.folderId !== null) {
        folderGrants.push(row)
        const bucket = folderGrantsByFolderId.get(row.folderId) ?? []
        bucket.push(row)
        folderGrantsByFolderId.set(row.folderId, bucket)
      }
    }

    let firstMatchingFolder: FolderNodeRow | null = null
    const inheritedPeople = new Map<string, StoredInheritedPreviewPerson>()
    for (const ancestor of ancestorFolders) {
      const grantsForFolder = folderGrantsByFolderId.get(ancestor.id) ?? []
      if (grantsForFolder.length === 0) {
        continue
      }
      firstMatchingFolder ??= ancestor
      for (const grant of grantsForFolder) {
        const people =
          grant.person !== null
            ? [grant.person]
            : (grant.tag?.persons.map((entry) => entry.person) ?? [])
        for (const person of people) {
          if (!inheritedPeople.has(person.id)) {
            inheritedPeople.set(person.id, toInheritedPreviewPerson(person))
          }
        }
      }
    }

    const effectiveUsers = computeMemoryUserLevels({
      viewMode: memory.viewMode,
      uploadMode: memory.uploadMode,
      memoryGrants,
      folderGrants,
      contactUserIds,
      ownerUserIds,
      includeContacts: true,
    })
    let uploaders = 0
    for (const level of effectiveUsers.values()) {
      if (level === 'contribute') {
        uploaders += 1
      }
    }

    const activeLink = memory.publicLinks[0] ?? null
    const fromFolderNode = firstMatchingFolder ?? parentFolder
    const inheritedList = [...inheritedPeople.values()]

    return {
      viewMode: memory.viewMode,
      uploadMode: memory.uploadMode,
      public: {
        active: activeLink !== null,
        link:
          activeLink === null
            ? null
            : {
                id: activeLink.id,
                token: activeLink.token,
                accessMode: activeLink.accessMode,
                createdAt: activeLink.createdAt.toISOString(),
              },
      },
      inherited: {
        fromFolder: {
          id: fromFolderNode.id,
          name: buildFolderPath(fromFolderNode.id, byId),
        },
        count: inheritedList.length,
        preview: inheritedList.slice(0, 3),
      },
      viewGrants,
      uploadGrants,
      contactsCount: contactUserIds.size,
      effective: {
        viewers: effectiveUsers.size,
        uploaders,
      },
    }
  }
}
