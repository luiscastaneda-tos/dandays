import type { AccessResolver } from '../../shared/access/access-resolver'
import { AppError } from '../../shared/errors/app-error'
import type { NotificationsPublisher } from '../../shared/notifications/notifications-publisher'
import { AVATAR_READ_URL_TTL_SECONDS } from '../../shared/storage/avatar'
import type { FileStorage } from '../../shared/storage/file-storage'
import type { AccessRepository } from './access.repository'

export const MAX_GRANTS_PER_RESOURCE = 100

export type MemoryViewMode = 'only_me' | 'inherit' | 'contacts' | 'selected'
export type MemoryUploadMode = 'only_me' | 'inherit' | 'contacts' | 'selected'

export type StoredGrantTarget =
  | {
      readonly type: 'person'
      readonly id: string
      readonly displayName: string
      readonly avatarPath: string | null
      readonly linked: boolean
    }
  | {
      readonly type: 'tag'
      readonly id: string
      readonly name: string
      readonly personCount: number
      readonly linkedCount: number
    }

export type GrantTarget =
  | {
      readonly type: 'person'
      readonly id: string
      readonly displayName: string
      readonly avatarUrl: string | null
      readonly linked: boolean
    }
  | {
      readonly type: 'tag'
      readonly id: string
      readonly name: string
      readonly personCount: number
      readonly linkedCount: number
    }

export interface StoredDirectGrant {
  readonly target: StoredGrantTarget
  readonly level: 'comment' | 'contribute'
}

export interface DirectGrant {
  readonly target: GrantTarget
  readonly level: 'comment' | 'contribute'
}

export interface StoredInheritedGrant {
  readonly fromFolder: { readonly id: string; readonly name: string }
  readonly target: StoredGrantTarget
  readonly level: 'comment'
}

export interface InheritedGrant {
  readonly fromFolder: { readonly id: string; readonly name: string }
  readonly target: GrantTarget
  readonly level: 'comment'
}

export interface StoredFolderAccess {
  readonly inheritsAccess: boolean
  readonly parent: { readonly id: string; readonly name: string } | null
  readonly direct: readonly StoredDirectGrant[]
  readonly inherited: readonly StoredInheritedGrant[]
}

export interface FolderAccessView {
  readonly inheritsAccess: boolean
  readonly parent: { readonly id: string; readonly name: string } | null
  readonly direct: readonly DirectGrant[]
  readonly inherited: readonly InheritedGrant[]
}

export interface StoredMemoryPublicLink {
  readonly id: string
  readonly token: string
  readonly accessMode: 'view_only' | 'contribute'
  readonly createdAt: string
}

export interface MemoryPublicLink {
  readonly id: string
  readonly token: string
  readonly url: string
  readonly accessMode: 'view_only' | 'contribute'
  readonly createdAt: string
}

export interface StoredInheritedPreviewPerson {
  readonly type: 'person'
  readonly id: string
  readonly displayName: string
  readonly avatarPath: string | null
  readonly linked: boolean
}

export interface InheritedPreviewPerson {
  readonly type: 'person'
  readonly id: string
  readonly displayName: string
  readonly avatarUrl: string | null
  readonly linked: boolean
}

export interface StoredMemoryGrantItem {
  readonly target: StoredGrantTarget
}

export interface MemoryGrantItem {
  readonly target: GrantTarget
}

export interface StoredMemoryAccess {
  readonly viewMode: MemoryViewMode
  readonly uploadMode: MemoryUploadMode
  readonly public: {
    readonly active: boolean
    readonly link: StoredMemoryPublicLink | null
  }
  readonly inherited: {
    readonly fromFolder: { readonly id: string; readonly name: string }
    readonly count: number
    readonly preview: readonly StoredInheritedPreviewPerson[]
  }
  readonly viewGrants: readonly StoredMemoryGrantItem[]
  readonly uploadGrants: readonly StoredMemoryGrantItem[]
  readonly contactsCount: number
  readonly effective: {
    readonly viewers: number
    readonly uploaders: number
  }
}

export interface MemoryAccessView {
  readonly viewMode: MemoryViewMode
  readonly uploadMode: MemoryUploadMode
  readonly public: {
    readonly active: boolean
    readonly link: MemoryPublicLink | null
  }
  readonly inherited: {
    readonly fromFolder: { readonly id: string; readonly name: string }
    readonly count: number
    readonly preview: readonly InheritedPreviewPerson[]
  }
  readonly viewGrants: readonly MemoryGrantItem[]
  readonly uploadGrants: readonly MemoryGrantItem[]
  readonly contactsCount: number
  readonly effective: {
    readonly viewers: number
    readonly uploaders: number
  }
}

export type FolderGrantInput =
  | { readonly personId: string; readonly tagId?: undefined }
  | { readonly tagId: string; readonly personId?: undefined }

export type MemoryTargetInput = FolderGrantInput

export type MemoryGrantInput =
  | {
      readonly personId: string
      readonly tagId?: undefined
      readonly level: 'comment' | 'contribute'
    }
  | {
      readonly tagId: string
      readonly personId?: undefined
      readonly level: 'comment' | 'contribute'
    }

export interface UpdateFolderAccessInput {
  readonly inheritsAccess: boolean
  readonly grants: readonly FolderGrantInput[]
}

export interface UpdateMemoryAccessInput {
  readonly viewMode: MemoryViewMode
  readonly uploadMode: MemoryUploadMode
  readonly viewGrants: readonly MemoryTargetInput[]
  readonly uploadGrants: readonly MemoryTargetInput[]
  readonly public: boolean
}

export type UpdateAccessOutcome<TData> =
  | { readonly status: 'not_found' }
  | { readonly status: 'invalid_targets' }
  | {
      readonly status: 'updated'
      readonly data: TData
      readonly newlySharedUserIds: readonly string[]
      readonly newlyCollabUserIds: readonly string[]
    }

function collectFolderAvatarPaths(
  direct: readonly StoredDirectGrant[],
  inherited: readonly StoredInheritedGrant[],
): string[] {
  const paths: string[] = []
  for (const grant of direct) {
    if (grant.target.type === 'person' && grant.target.avatarPath !== null) {
      paths.push(grant.target.avatarPath)
    }
  }
  for (const grant of inherited) {
    if (grant.target.type === 'person' && grant.target.avatarPath !== null) {
      paths.push(grant.target.avatarPath)
    }
  }
  return paths
}

function collectMemoryAvatarPaths(stored: StoredMemoryAccess): string[] {
  const paths: string[] = []
  for (const person of stored.inherited.preview) {
    if (person.avatarPath !== null) {
      paths.push(person.avatarPath)
    }
  }
  for (const grant of [...stored.viewGrants, ...stored.uploadGrants]) {
    if (grant.target.type === 'person' && grant.target.avatarPath !== null) {
      paths.push(grant.target.avatarPath)
    }
  }
  return paths
}

function hydrateTarget(target: StoredGrantTarget, urls: ReadonlyMap<string, string>): GrantTarget {
  if (target.type === 'tag') {
    return target
  }
  return {
    type: 'person',
    id: target.id,
    displayName: target.displayName,
    avatarUrl: target.avatarPath === null ? null : (urls.get(target.avatarPath) ?? null),
    linked: target.linked,
  }
}

function deduplicateFolderGrants(grants: readonly FolderGrantInput[]): FolderGrantInput[] {
  const seen = new Set<string>()
  const unique: FolderGrantInput[] = []
  for (const grant of grants) {
    const key = grant.personId !== undefined ? `p:${grant.personId}` : `t:${grant.tagId}`
    if (!seen.has(key)) {
      seen.add(key)
      unique.push(grant)
    }
  }
  return unique
}

function deduplicateMemoryGrants(
  viewGrants: readonly MemoryTargetInput[],
  uploadGrants: readonly MemoryTargetInput[],
): MemoryGrantInput[] {
  const byKey = new Map<string, MemoryGrantInput>()
  for (const grant of viewGrants) {
    const key = grant.personId !== undefined ? `p:${grant.personId}` : `t:${grant.tagId}`
    if (!byKey.has(key)) {
      byKey.set(
        key,
        grant.personId !== undefined
          ? { personId: grant.personId, level: 'comment' }
          : { tagId: grant.tagId, level: 'comment' },
      )
    }
  }
  for (const grant of uploadGrants) {
    const key = grant.personId !== undefined ? `p:${grant.personId}` : `t:${grant.tagId}`
    byKey.set(
      key,
      grant.personId !== undefined
        ? { personId: grant.personId, level: 'contribute' }
        : { tagId: grant.tagId, level: 'contribute' },
    )
  }
  return [...byKey.values()]
}

export class AccessService {
  private readonly normalizedAppUrl: string

  constructor(
    private readonly repository: AccessRepository,
    private readonly accessResolver: AccessResolver,
    private readonly avatars: FileStorage,
    private readonly notifications: NotificationsPublisher,
    appUrl = 'http://localhost:3000',
  ) {
    this.normalizedAppUrl = appUrl.replace(/\/+$/, '')
  }

  async getFolderAccess(userId: string, folderId: string): Promise<FolderAccessView> {
    const resolved = await this.accessResolver.resolveFolder(userId, folderId)
    if (resolved === null) {
      throw new AppError('NOT_FOUND', { resource: 'folder' })
    }
    if (resolved.role !== 'owner') {
      throw new AppError('FORBIDDEN')
    }
    const stored = await this.repository.getFolderAccess(resolved.accountId, folderId)
    if (stored === null) {
      throw new AppError('NOT_FOUND', { resource: 'folder' })
    }
    return await this.hydrateFolderAccess(stored)
  }

  async updateFolderAccess(
    userId: string,
    folderId: string,
    input: UpdateFolderAccessInput,
  ): Promise<FolderAccessView> {
    const resolved = await this.accessResolver.resolveFolder(userId, folderId)
    if (resolved === null) {
      throw new AppError('NOT_FOUND', { resource: 'folder' })
    }
    if (resolved.role !== 'owner') {
      throw new AppError('FORBIDDEN')
    }
    const outcome = await this.repository.replaceFolderAccess({
      accountId: resolved.accountId,
      actorUserId: userId,
      folderId,
      inheritsAccess: input.inheritsAccess,
      grants: deduplicateFolderGrants(input.grants),
    })
    if (outcome.status === 'not_found') {
      throw new AppError('NOT_FOUND', { resource: 'folder' })
    }
    if (outcome.status === 'invalid_targets') {
      throw new AppError('VALIDATION_ERROR', {
        fields: [{ field: 'grants', message: 'Every person or tag must belong to your account.' }],
      })
    }
    await Promise.all(
      outcome.newlySharedUserIds.map((targetUserId) =>
        this.notifications.publish({
          type: 'folder_shared',
          userId: targetUserId,
          actorUserId: userId,
          folderId,
        }),
      ),
    )
    return await this.hydrateFolderAccess(outcome.data)
  }

  async getMemoryAccess(userId: string, memoryId: string): Promise<MemoryAccessView> {
    const resolved = await this.accessResolver.resolveMemory(userId, memoryId)
    if (resolved === null) {
      throw new AppError('NOT_FOUND', { resource: 'memory' })
    }
    if (resolved.role !== 'owner') {
      throw new AppError('FORBIDDEN')
    }
    const stored = await this.repository.getMemoryAccess(resolved.accountId, memoryId)
    if (stored === null) {
      throw new AppError('NOT_FOUND', { resource: 'memory' })
    }
    return await this.hydrateMemoryAccess(stored)
  }

  async updateMemoryAccess(
    userId: string,
    memoryId: string,
    input: UpdateMemoryAccessInput,
  ): Promise<MemoryAccessView> {
    const resolved = await this.accessResolver.resolveMemory(userId, memoryId)
    if (resolved === null) {
      throw new AppError('NOT_FOUND', { resource: 'memory' })
    }
    if (resolved.role !== 'owner') {
      throw new AppError('FORBIDDEN')
    }
    if (input.uploadMode === 'contacts' && input.viewMode !== 'contacts') {
      throw new AppError('VALIDATION_ERROR', {
        fields: [
          {
            field: 'body.viewMode',
            message: 'When all contacts can upload, viewMode must be contacts.',
          },
        ],
      })
    }
    if (input.viewGrants.length + input.uploadGrants.length > MAX_GRANTS_PER_RESOURCE) {
      throw new AppError('VALIDATION_ERROR', {
        fields: [
          {
            field: 'grants',
            message: `Use at most ${String(MAX_GRANTS_PER_RESOURCE)} grants in total.`,
          },
        ],
      })
    }
    const outcome = await this.repository.replaceMemoryAccess({
      accountId: resolved.accountId,
      actorUserId: userId,
      memoryId,
      viewMode: input.viewMode,
      uploadMode: input.uploadMode,
      grants: deduplicateMemoryGrants(input.viewGrants, input.uploadGrants),
      isPublic: input.public,
    })
    if (outcome.status === 'not_found') {
      throw new AppError('NOT_FOUND', { resource: 'memory' })
    }
    if (outcome.status === 'invalid_targets') {
      throw new AppError('VALIDATION_ERROR', {
        fields: [{ field: 'grants', message: 'Every person or tag must belong to your account.' }],
      })
    }
    await Promise.all([
      ...outcome.newlySharedUserIds.map((targetUserId) =>
        this.notifications.publish({
          type: 'memory_shared',
          userId: targetUserId,
          actorUserId: userId,
          memoryId,
        }),
      ),
      ...outcome.newlyCollabUserIds.map((targetUserId) =>
        this.notifications.publish({
          type: 'memory_collaboration_invited',
          userId: targetUserId,
          actorUserId: userId,
          memoryId,
        }),
      ),
    ])
    return await this.hydrateMemoryAccess(outcome.data)
  }

  private async hydrateFolderAccess(stored: StoredFolderAccess): Promise<FolderAccessView> {
    const urls = await this.avatars.createSignedReadUrls(
      collectFolderAvatarPaths(stored.direct, stored.inherited),
      AVATAR_READ_URL_TTL_SECONDS,
    )
    return {
      inheritsAccess: stored.inheritsAccess,
      parent: stored.parent,
      direct: stored.direct.map((grant) => ({
        target: hydrateTarget(grant.target, urls),
        level: grant.level,
      })),
      inherited: stored.inherited.map((grant) => ({
        fromFolder: grant.fromFolder,
        target: hydrateTarget(grant.target, urls),
        level: grant.level,
      })),
    }
  }

  private async hydrateMemoryAccess(stored: StoredMemoryAccess): Promise<MemoryAccessView> {
    const urls = await this.avatars.createSignedReadUrls(
      collectMemoryAvatarPaths(stored),
      AVATAR_READ_URL_TTL_SECONDS,
    )
    return {
      viewMode: stored.viewMode,
      uploadMode: stored.uploadMode,
      public: {
        active: stored.public.active,
        link:
          stored.public.link === null
            ? null
            : {
                id: stored.public.link.id,
                token: stored.public.link.token,
                url: `${this.normalizedAppUrl}/r/${stored.public.link.token}`,
                accessMode: stored.public.link.accessMode,
                createdAt: stored.public.link.createdAt,
              },
      },
      inherited: {
        fromFolder: stored.inherited.fromFolder,
        count: stored.inherited.count,
        preview: stored.inherited.preview.map((person) => ({
          type: 'person',
          id: person.id,
          displayName: person.displayName,
          avatarUrl: person.avatarPath === null ? null : (urls.get(person.avatarPath) ?? null),
          linked: person.linked,
        })),
      },
      viewGrants: stored.viewGrants.map((grant) => ({
        target: hydrateTarget(grant.target, urls),
      })),
      uploadGrants: stored.uploadGrants.map((grant) => ({
        target: hydrateTarget(grant.target, urls),
      })),
      contactsCount: stored.contactsCount,
      effective: stored.effective,
    }
  }
}
