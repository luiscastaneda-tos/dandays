import { randomUUID } from 'node:crypto'
import {
  viewerPermissionsForFolder,
  type FolderViewerPermissions,
} from '../../shared/access/access-policy'
import type { AccessResolver } from '../../shared/access/access-resolver'
import { AppError } from '../../shared/errors/app-error'
import {
  applyViewerOverride,
  EMPTY_VIEWER_IDENTITY_RESOLVER,
  type ViewerIdentityResolver,
} from '../../shared/persons/viewer-identity-resolver'
import { AVATAR_READ_URL_TTL_SECONDS } from '../../shared/storage/avatar'
import {
  buildCoverStorageKey,
  COVER_MAX_BYTES,
  extensionForCoverContentType,
  isOwnedCoverStorageKey,
} from '../../shared/storage/cover-rules'
import type { FileStorage } from '../../shared/storage/file-storage'
import { MEDIA_READ_URL_TTL_SECONDS } from '../../shared/storage/media-rules'
import type { FoldersRepository } from './folders.repository'

export const FOLDER_NAME_MAX_LENGTH = 80
export const FOLDER_MAX_DEPTH = 10
export const FOLDERS_MAX_PER_LEVEL = 200
export const COVER_OPTIONS_DEFAULT_LIMIT = 24
export const COVER_OPTIONS_MAX_LIMIT = 50
const COVER_UPLOAD_URL_TTL_SECONDS = 7200

export type FolderAccessMode = 'private' | 'shared' | 'inherited'

export interface StoredCoverMedia {
  readonly mediaId: string | null
  readonly storageKey: string
  readonly isAuto: boolean
}

export interface CoverMedia {
  readonly mediaId: string | null
  readonly url: string | null
  readonly isAuto: boolean
}

export interface CoverUploadUrlInput {
  readonly contentType: string
  readonly sizeBytes: number
}

export interface CoverUploadUrlResult {
  readonly uploadUrl: string
  readonly storageKey: string
  readonly expiresIn: number
}

export interface SetFolderCoverInput {
  readonly mediaId?: string | null | undefined
  readonly storageKey?: string | null | undefined
}

export interface StoredAccessPreviewPerson {
  readonly displayName: string
  readonly avatarPath: string | null
}

export interface AccessPreviewPerson {
  readonly displayName: string
  readonly avatarUrl: string | null
}

export interface StoredFolderAccessSummary {
  readonly mode: FolderAccessMode
  readonly inheritsAccess: boolean
  readonly peopleCount: number
  readonly preview: readonly StoredAccessPreviewPerson[]
}

export interface FolderAccessSummary {
  readonly mode: FolderAccessMode
  readonly inheritsAccess: boolean
  readonly peopleCount: number
  readonly preview: readonly AccessPreviewPerson[]
}

export interface StoredFolderItem {
  readonly id: string
  readonly name: string
  readonly parentId: string | null
  readonly memoryCount: number
  readonly folderCount: number
  readonly cover: StoredCoverMedia | null
  readonly access: StoredFolderAccessSummary | null
  readonly createdAt: string
  readonly updatedAt: string
}

export interface FolderItem {
  readonly id: string
  readonly name: string
  readonly parentId: string | null
  readonly memoryCount: number
  readonly folderCount: number
  readonly cover: CoverMedia | null
  readonly access: FolderAccessSummary | null
  readonly updatedAt: string
}

export interface FolderBreadcrumb {
  readonly id: string
  readonly name: string
}

export interface FolderOwnerSummary {
  readonly userId: string
  readonly displayName: string
}

export interface FolderDetail {
  readonly id: string
  readonly name: string
  readonly parentId: string | null
  readonly breadcrumbs: readonly FolderBreadcrumb[]
  readonly owner: FolderOwnerSummary | null
  readonly memoryCount: number
  readonly folderCount: number
  readonly cover: CoverMedia | null
  readonly access: FolderAccessSummary | null
  readonly viewer: FolderViewerPermissions
  readonly createdAt: string
}

export interface StoredCoverOption {
  readonly mediaId: string
  readonly memoryId: string
  readonly memoryTitle: string
  readonly storageKey: string
  readonly createdAt: string
}

export interface CoverOption {
  readonly mediaId: string
  readonly memoryId: string
  readonly memoryTitle: string
  readonly url: string | null
  readonly createdAt: string
}

export interface ListCoverOptionsResult {
  readonly items: readonly CoverOption[]
  readonly nextCursor: string | null
}

export type CreateFolderOutcome =
  | { readonly status: 'created'; readonly folder: StoredFolderItem }
  | { readonly status: 'parent_not_found' }
  | { readonly status: 'too_deep' }

export type UpdateFolderOutcome =
  | { readonly status: 'updated'; readonly folder: StoredFolderItem }
  | { readonly status: 'not_found' }
  | { readonly status: 'parent_not_found' }
  | { readonly status: 'invalid_move' }
  | { readonly status: 'too_deep' }

export type RemoveFolderOutcome =
  | { readonly status: 'deleted'; readonly coverStorageKey: string | null }
  | { readonly status: 'not_found' }
  | { readonly status: 'not_empty'; readonly folderCount: number; readonly memoryCount: number }

export type SetFolderCoverOutcome =
  | {
      readonly status: 'updated'
      readonly cover: StoredCoverMedia | null
      readonly previousCoverStorageKey: string | null
    }
  | { readonly status: 'not_found' }
  | { readonly status: 'invalid_cover' }

export class FoldersService {
  constructor(
    private readonly repository: FoldersRepository,
    private readonly accessResolver: AccessResolver,
    private readonly memoriesStorage: FileStorage,
    private readonly avatarsStorage: FileStorage,
    private readonly identityResolver: ViewerIdentityResolver = EMPTY_VIEWER_IDENTITY_RESOLVER,
  ) {}

  async list(userId: string, accountId: string, parentId?: string): Promise<readonly FolderItem[]> {
    let targetAccountId = accountId
    let isOwner = true
    if (parentId !== undefined) {
      const access = await this.accessResolver.resolveFolder(userId, parentId)
      if (access === null) {
        throw new AppError('NOT_FOUND', { resource: 'folder' })
      }
      targetAccountId = access.accountId
      isOwner = access.role === 'owner'
    }
    const items = await this.repository.listChildren({
      accountId: targetAccountId,
      parentId: parentId ?? null,
      viewerUserId: userId,
      includeOwnerAccess: isOwner,
      limit: FOLDERS_MAX_PER_LEVEL,
    })
    return this.presentItems(items)
  }

  async getById(userId: string, viewerAccountId: string, folderId: string): Promise<FolderDetail> {
    const access = await this.accessResolver.resolveFolder(userId, folderId)
    if (access === null) {
      throw new AppError('NOT_FOUND', { resource: 'folder' })
    }
    const isOwner = access.role === 'owner'
    const [stored, chainRootToLeaf, rawOwner] = await Promise.all([
      this.repository.findById(folderId, isOwner, userId),
      this.accessResolver.getFolderChainRootToLeaf(folderId),
      isOwner ? Promise.resolve(null) : this.repository.findAccountOwner(access.accountId),
    ])
    if (stored === null) {
      throw new AppError('NOT_FOUND', { resource: 'folder' })
    }
    let ownerSummary = rawOwner
    if (rawOwner !== null) {
      const overrides = await this.identityResolver.findOverridesByAccount(viewerAccountId, [
        rawOwner.userId,
      ])
      const resolved = applyViewerOverride(
        {
          displayName: rawOwner.displayName,
          avatarPath: null,
        },
        overrides.get(rawOwner.userId),
      )
      ownerSummary = {
        ...rawOwner,
        displayName: resolved.displayName,
      }
    }
    const breadcrumbs = this.buildBreadcrumbs(
      chainRootToLeaf,
      isOwner,
      access.highestAccessibleFolderId,
    )
    const [presented] = await this.presentItems([stored])
    if (presented === undefined) {
      throw new AppError('NOT_FOUND', { resource: 'folder' })
    }
    return {
      id: presented.id,
      name: presented.name,
      parentId: isOwner ? presented.parentId : null,
      breadcrumbs,
      owner: ownerSummary,
      memoryCount: presented.memoryCount,
      folderCount: presented.folderCount,
      cover: presented.cover,
      access: presented.access,
      viewer: viewerPermissionsForFolder(access.role),
      createdAt: stored.createdAt,
    }
  }

  async create(
    accountId: string,
    input: { readonly name: string; readonly parentId: string | null },
  ): Promise<FolderItem> {
    const outcome = await this.repository.create({
      accountId,
      name: input.name,
      parentId: input.parentId,
      maxDepth: FOLDER_MAX_DEPTH,
    })
    switch (outcome.status) {
      case 'created': {
        const [presented] = await this.presentItems([outcome.folder])
        if (presented === undefined) {
          throw new AppError('INTERNAL_ERROR')
        }
        return presented
      }
      case 'parent_not_found':
        throw new AppError('NOT_FOUND', { resource: 'folder' })
      case 'too_deep':
        throw new AppError('FOLDER_TOO_DEEP')
    }
  }

  async update(
    userId: string,
    accountId: string,
    folderId: string,
    input: { readonly name?: string | undefined; readonly parentId?: string | null | undefined },
  ): Promise<FolderItem> {
    await this.assertOwnerAccess(userId, folderId)
    const outcome = await this.repository.update({
      accountId,
      folderId,
      name: input.name,
      parentId: input.parentId,
      maxDepth: FOLDER_MAX_DEPTH,
    })
    switch (outcome.status) {
      case 'updated': {
        const [presented] = await this.presentItems([outcome.folder])
        if (presented === undefined) {
          throw new AppError('INTERNAL_ERROR')
        }
        return presented
      }
      case 'not_found':
      case 'parent_not_found':
        throw new AppError('NOT_FOUND', { resource: 'folder' })
      case 'invalid_move':
        throw new AppError('INVALID_FOLDER_MOVE')
      case 'too_deep':
        throw new AppError('FOLDER_TOO_DEEP')
    }
  }

  async remove(userId: string, accountId: string, folderId: string): Promise<void> {
    await this.assertOwnerAccess(userId, folderId)
    const outcome = await this.repository.remove(accountId, folderId)
    switch (outcome.status) {
      case 'deleted':
        if (outcome.coverStorageKey !== null) {
          await this.deleteCoverBestEffort(outcome.coverStorageKey)
        }
        return
      case 'not_found':
        throw new AppError('NOT_FOUND', { resource: 'folder' })
      case 'not_empty':
        throw new AppError('FOLDER_NOT_EMPTY', {
          folderCount: outcome.folderCount,
          memoryCount: outcome.memoryCount,
        })
    }
  }

  async createCoverUploadUrl(
    userId: string,
    accountId: string,
    folderId: string,
    input: CoverUploadUrlInput,
  ): Promise<CoverUploadUrlResult> {
    await this.assertOwnerAccess(userId, folderId)
    const extension = extensionForCoverContentType(input.contentType)
    if (extension === null) {
      throw new AppError('MEDIA_TYPE_NOT_ALLOWED', { index: 0, contentType: input.contentType })
    }
    if (input.sizeBytes <= 0) {
      throw new AppError('INVALID_COVER')
    }
    if (input.sizeBytes > COVER_MAX_BYTES) {
      throw new AppError('FILE_TOO_LARGE', { index: 0, maxBytes: COVER_MAX_BYTES })
    }
    const storageKey = buildCoverStorageKey(accountId, 'folders', folderId, randomUUID(), extension)
    const signed = await this.memoriesStorage.createSignedUploadUrl(storageKey)
    return {
      uploadUrl: signed.uploadUrl,
      storageKey,
      expiresIn: COVER_UPLOAD_URL_TTL_SECONDS,
    }
  }

  async setCover(
    userId: string,
    accountId: string,
    folderId: string,
    input: SetFolderCoverInput,
  ): Promise<{ readonly cover: CoverMedia | null }> {
    await this.assertOwnerAccess(userId, folderId)
    const mediaId = input.mediaId ?? null
    const storageKey = input.storageKey ?? null
    if (mediaId !== null && storageKey !== null) {
      throw new AppError('INVALID_COVER')
    }
    if (storageKey !== null) {
      if (!isOwnedCoverStorageKey(storageKey, accountId, 'folders', folderId)) {
        throw new AppError('INVALID_COVER')
      }
      const stat = await this.memoriesStorage.stat(storageKey)
      if (stat === null) {
        throw new AppError('MEDIA_NOT_UPLOADED')
      }
    }
    const inheritingIds =
      mediaId !== null ? await this.accessResolver.getInheritingSubtreeFolderIds(folderId) : []
    const outcome = await this.repository.setCover({
      accountId,
      folderId,
      mediaId,
      storageKey,
      inheritingFolderIds: inheritingIds,
    })
    switch (outcome.status) {
      case 'updated': {
        if (
          outcome.previousCoverStorageKey !== null &&
          outcome.previousCoverStorageKey !== storageKey
        ) {
          await this.deleteCoverBestEffort(outcome.previousCoverStorageKey)
        }
        if (outcome.cover === null) {
          return { cover: null }
        }
        const url = await this.memoriesStorage.createSignedReadUrl(
          outcome.cover.storageKey,
          MEDIA_READ_URL_TTL_SECONDS,
        )
        return {
          cover: {
            mediaId: outcome.cover.mediaId,
            url,
            isAuto: outcome.cover.isAuto,
          },
        }
      }
      case 'not_found':
        throw new AppError('NOT_FOUND', { resource: 'folder' })
      case 'invalid_cover':
        throw new AppError('INVALID_COVER')
    }
  }

  async listCoverOptions(
    userId: string,
    folderId: string,
    query: { readonly cursor?: string | undefined; readonly limit: number },
  ): Promise<ListCoverOptionsResult> {
    await this.assertOwnerAccess(userId, folderId)
    const inheritingIds = await this.accessResolver.getInheritingSubtreeFolderIds(folderId)
    const stored = await this.repository.listCoverOptions({
      inheritingFolderIds: inheritingIds,
      cursor: query.cursor,
      limit: query.limit,
    })
    const signedUrls = await this.memoriesStorage.createSignedReadUrls(
      stored.items.map((item) => item.storageKey),
      MEDIA_READ_URL_TTL_SECONDS,
    )
    return {
      items: stored.items.map((item) => ({
        mediaId: item.mediaId,
        memoryId: item.memoryId,
        memoryTitle: item.memoryTitle,
        url: signedUrls.get(item.storageKey) ?? null,
        createdAt: item.createdAt,
      })),
      nextCursor: stored.nextCursor,
    }
  }

  private async deleteCoverBestEffort(storageKey: string): Promise<void> {
    await this.memoriesStorage.delete(storageKey).catch(() => undefined)
  }

  private async assertOwnerAccess(userId: string, folderId: string): Promise<void> {
    const access = await this.accessResolver.resolveFolder(userId, folderId)
    if (access === null) {
      throw new AppError('NOT_FOUND', { resource: 'folder' })
    }
    if (access.role !== 'owner') {
      throw new AppError('FORBIDDEN')
    }
  }

  private buildBreadcrumbs(
    chainRootToLeaf: readonly { readonly id: string; readonly name: string }[],
    isOwner: boolean,
    highestAccessibleFolderId: string | null,
  ): readonly FolderBreadcrumb[] {
    if (isOwner || highestAccessibleFolderId === null) {
      return chainRootToLeaf.map((node) => ({ id: node.id, name: node.name }))
    }
    const startIndex = chainRootToLeaf.findIndex((node) => node.id === highestAccessibleFolderId)
    const slice = startIndex === -1 ? chainRootToLeaf : chainRootToLeaf.slice(startIndex)
    return slice.map((node) => ({ id: node.id, name: node.name }))
  }

  private async presentItems(items: readonly StoredFolderItem[]): Promise<readonly FolderItem[]> {
    const coverKeys: string[] = []
    const avatarPaths: string[] = []
    for (const item of items) {
      if (item.cover !== null) {
        coverKeys.push(item.cover.storageKey)
      }
      if (item.access !== null) {
        for (const person of item.access.preview) {
          if (person.avatarPath !== null) {
            avatarPaths.push(person.avatarPath)
          }
        }
      }
    }
    const [signedCovers, signedAvatars] = await Promise.all([
      this.memoriesStorage.createSignedReadUrls(coverKeys, MEDIA_READ_URL_TTL_SECONDS),
      this.avatarsStorage.createSignedReadUrls(avatarPaths, AVATAR_READ_URL_TTL_SECONDS),
    ])
    return items.map((item) => ({
      id: item.id,
      name: item.name,
      parentId: item.parentId,
      memoryCount: item.memoryCount,
      folderCount: item.folderCount,
      cover:
        item.cover === null
          ? null
          : {
              mediaId: item.cover.mediaId,
              url: signedCovers.get(item.cover.storageKey) ?? null,
              isAuto: item.cover.isAuto,
            },
      access:
        item.access === null
          ? null
          : {
              mode: item.access.mode,
              inheritsAccess: item.access.inheritsAccess,
              peopleCount: item.access.peopleCount,
              preview: item.access.preview.map((person) => ({
                displayName: person.displayName,
                avatarUrl:
                  person.avatarPath === null
                    ? null
                    : (signedAvatars.get(person.avatarPath) ?? null),
              })),
            },
      updatedAt: item.updatedAt,
    }))
  }
}
