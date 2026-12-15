import {
  viewerPermissionsForMemory,
  type MemoryViewerPermissions,
} from '../../shared/access/access-policy'
import type { AccessResolver } from '../../shared/access/access-resolver'
import { AppError } from '../../shared/errors/app-error'
import {
  applyViewerOverride,
  EMPTY_VIEWER_IDENTITY_RESOLVER,
  EMPTY_VIEWER_OVERRIDES,
  type ViewerIdentityResolver,
} from '../../shared/persons/viewer-identity-resolver'
import { AVATAR_READ_URL_TTL_SECONDS } from '../../shared/storage/avatar'
import type { FileStorage } from '../../shared/storage/file-storage'
import { buildMemoryExcerpt, MEDIA_READ_URL_TTL_SECONDS } from '../../shared/storage/media-rules'
import type { MemoriesRepository } from './memories.repository'

export const MEMORY_TITLE_MAX_LENGTH = 120
export const MEMORY_DESCRIPTION_MAX_LENGTH = 5000
export const MEMORY_PLACE_MAX_LENGTH = 200
export const MEMORY_MENTIONS_MAX_COUNT = 50
export const MEMORIES_DEFAULT_LIMIT = 20
export const MEMORIES_MAX_LIMIT = 50

export type MemoriesSortMode = 'recent' | 'happened'
export type MemoryAccessMode = 'private' | 'shared' | 'inherited' | 'collab'

export interface StoredMemoryCover {
  readonly mediaId: string
  readonly storageKey: string
  readonly isAuto: boolean
}

export interface MemoryCover {
  readonly mediaId: string
  readonly url: string | null
  readonly isAuto: boolean
}

export interface StoredPreviewPerson {
  readonly displayName: string
  readonly avatarPath: string | null
}

export interface PreviewPerson {
  readonly displayName: string
  readonly avatarUrl: string | null
}

export interface StoredMemoryCardAccess {
  readonly mode: MemoryAccessMode
  readonly peopleCount: number
  readonly preview: readonly StoredPreviewPerson[]
}

export interface MemoryCardAccess {
  readonly mode: MemoryAccessMode
  readonly peopleCount: number
  readonly preview: readonly PreviewPerson[]
}

export interface MemoryCounts {
  readonly photos: number
  readonly videos: number
  readonly audios: number
  readonly comments: number
  readonly likes: number
}

export interface StoredMemoryCard {
  readonly id: string
  readonly title: string
  readonly description: string | null
  readonly happenedAt: string | null
  readonly place: string | null
  readonly folder: { readonly id: string; readonly path: string | null }
  readonly cover: StoredMemoryCover | null
  readonly counts: MemoryCounts
  readonly access: StoredMemoryCardAccess | null
  readonly createdAt: string
}

export interface MemoryCard {
  readonly id: string
  readonly title: string
  readonly excerpt: string | null
  readonly happenedAt: string | null
  readonly happenedAtIsEstimated: boolean
  readonly place: string | null
  readonly folder: { readonly id: string; readonly path: string | null }
  readonly cover: MemoryCover | null
  readonly counts: MemoryCounts
  readonly access: MemoryCardAccess | null
  readonly createdAt: string
}

export interface MemoryYearCount {
  readonly year: number
  readonly count: number
}

export type PersonMemoriesFilter = 'all' | 'me' | 'them'

export interface StoredPersonMemoryItem {
  readonly card: StoredMemoryCard
  readonly sharedBy: 'me' | 'them'
  readonly owner: {
    readonly userId: string
    readonly displayName: string
    readonly avatarPath: string | null
  }
}

export interface PersonMemoryItem {
  readonly card: MemoryCard
  readonly sharedBy: 'me' | 'them'
  readonly owner: {
    readonly userId: string
    readonly displayName: string
    readonly avatarUrl: string | null
  }
}

export interface StoredPersonMemoriesResult {
  readonly items: readonly StoredPersonMemoryItem[]
  readonly counts: { readonly all: number; readonly me: number; readonly them: number }
  readonly nextCursor: string | null
}

export interface PersonMemoriesResult {
  readonly items: readonly PersonMemoryItem[]
  readonly counts: { readonly all: number; readonly me: number; readonly them: number }
  readonly nextCursor: string | null
}

export interface ListMemoriesQuery {
  readonly sort: MemoriesSortMode
  readonly limit: number
  readonly cursor?: string | undefined
  readonly folderId?: string | undefined
  readonly year?: number | undefined
}

export interface ListMemoriesResult {
  readonly items: readonly MemoryCard[]
  readonly nextCursor: string | null
}

export interface StoredMemoryMention {
  readonly personId: string
  readonly displayName: string
  readonly avatarPath: string | null
}

export interface MemoryMention {
  readonly personId: string
  readonly displayName: string
  readonly avatarUrl: string | null
}

export interface StoredMemoryContribution {
  readonly user: {
    readonly userId: string
    readonly displayName: string
    readonly avatarPath: string | null
  }
  readonly photos: number
  readonly videos: number
  readonly audios: number
}

export interface MemoryContribution {
  readonly user: {
    readonly userId: string
    readonly displayName: string
    readonly avatarUrl: string | null
  }
  readonly photos: number
  readonly videos: number
  readonly audios: number
}

export interface StoredMemoryDetailAccess {
  readonly inherited: {
    readonly fromFolder: { readonly id: string; readonly name: string }
    readonly peopleCount: number
  } | null
  readonly direct: {
    readonly comment: number
    readonly contribute: number
  }
  readonly peopleCount: number
  readonly preview: readonly StoredPreviewPerson[]
}

export interface MemoryDetailAccess {
  readonly inherited: {
    readonly fromFolder: { readonly id: string; readonly name: string }
    readonly peopleCount: number
  } | null
  readonly direct: {
    readonly comment: number
    readonly contribute: number
  }
  readonly peopleCount: number
  readonly preview: readonly PreviewPerson[]
}

export interface StoredMemoryDetail {
  readonly id: string
  readonly accountId: string
  readonly title: string
  readonly description: string | null
  readonly happenedAt: string | null
  readonly place: string | null
  readonly folder: { readonly id: string; readonly name: string }
  readonly owner: {
    readonly userId: string
    readonly displayName: string
    readonly username: string
    readonly avatarPath: string | null
  }
  readonly cover: StoredMemoryCover | null
  readonly mentions: readonly StoredMemoryMention[]
  readonly counts: MemoryCounts
  readonly likes: {
    readonly likedByMe: boolean
    readonly preview: readonly {
      readonly userId: string
      readonly displayName: string
      readonly avatarPath: string | null
    }[]
  }
  readonly contributions: readonly StoredMemoryContribution[]
  readonly storageBytes: number
  readonly access: StoredMemoryDetailAccess | null
  readonly createdAt: string
  readonly updatedAt: string
}

export interface MemoryDetail {
  readonly id: string
  readonly title: string
  readonly description: string | null
  readonly happenedAt: string | null
  readonly place: string | null
  readonly folder: { readonly id: string; readonly name: string }
  readonly breadcrumbs: readonly { readonly id: string; readonly name: string }[]
  readonly owner: {
    readonly userId: string
    readonly displayName: string
    readonly username: string
    readonly avatarUrl: string | null
  }
  readonly cover: MemoryCover | null
  readonly mentions: readonly MemoryMention[] | null
  readonly counts: MemoryCounts
  readonly likes: {
    readonly likedByMe: boolean
    readonly preview: readonly PreviewPerson[]
  }
  readonly contributions: readonly MemoryContribution[]
  readonly storageBytes: number | null
  readonly access: MemoryDetailAccess | null
  readonly viewer: MemoryViewerPermissions
  readonly createdAt: string
  readonly updatedAt: string
}

export interface CreateMemoryInput {
  readonly folderId: string
  readonly title: string
  readonly description: string | null
  readonly happenedAt: string | null
  readonly place: string | null
  readonly mentionPersonIds: readonly string[]
}

export interface UpdateMemoryInput {
  readonly folderId?: string | undefined
  readonly title?: string | undefined
  readonly description?: string | null | undefined
  readonly happenedAt?: string | null | undefined
  readonly place?: string | null | undefined
}

export type CreateMemoryOutcome =
  | { readonly status: 'created'; readonly memoryId: string }
  | { readonly status: 'folder_not_found' }
  | { readonly status: 'invalid_mentions' }

export type UpdateMemoryOutcome =
  | { readonly status: 'updated' }
  | { readonly status: 'not_found' }
  | { readonly status: 'folder_not_found' }

export type ReplaceMentionsOutcome =
  | { readonly status: 'updated'; readonly mentions: readonly StoredMemoryMention[] }
  | { readonly status: 'not_found' }
  | { readonly status: 'invalid_mentions' }

export type SetMemoryCoverOutcome =
  | { readonly status: 'updated'; readonly cover: StoredMemoryCover | null }
  | { readonly status: 'not_found' }
  | { readonly status: 'invalid_cover' }

export type RemoveMemoryOutcome =
  | { readonly status: 'deleted'; readonly storageKeys: readonly string[] }
  | { readonly status: 'not_found' }

function isFutureDateOnly(dateOnly: string, now: Date): boolean {
  const todayUtc = now.toISOString().slice(0, 10)
  return dateOnly > todayUtc
}

export class MemoriesService {
  constructor(
    private readonly repository: MemoriesRepository,
    private readonly accessResolver: AccessResolver,
    private readonly memoriesStorage: FileStorage,
    private readonly avatarsStorage: FileStorage,
    private readonly now: () => Date = () => new Date(),
    private readonly identityResolver: ViewerIdentityResolver = EMPTY_VIEWER_IDENTITY_RESOLVER,
  ) {}

  async listOwned(accountId: string, query: ListMemoriesQuery): Promise<ListMemoriesResult> {
    let filterFolderIds: readonly string[] | undefined
    if (query.folderId !== undefined) {
      filterFolderIds = await this.repository.listSubtreeFolderIds(accountId, query.folderId)
      if (filterFolderIds.length === 0) {
        return { items: [], nextCursor: null }
      }
    }
    const stored = await this.repository.listByAccount({
      accountId,
      sort: query.sort,
      limit: query.limit,
      cursor: query.cursor,
      folderIds: filterFolderIds,
      year: query.year,
      includeFolderPath: true,
      includeOwnerAccess: true,
    })
    return {
      items: await this.presentCards(stored.items),
      nextCursor: stored.nextCursor,
    }
  }

  async listYears(
    accountId: string,
    folderId?: string,
  ): Promise<{ readonly items: readonly MemoryYearCount[] }> {
    let filterFolderIds: readonly string[] | undefined
    if (folderId !== undefined) {
      filterFolderIds = await this.repository.listSubtreeFolderIds(accountId, folderId)
      if (filterFolderIds.length === 0) {
        return { items: [] }
      }
    }
    const items = await this.repository.listYears(accountId, filterFolderIds)
    return { items }
  }

  async listForPerson(
    viewerUserId: string,
    accountId: string,
    personId: string,
    query: {
      readonly sharedBy: PersonMemoriesFilter
      readonly limit: number
      readonly cursor?: string | undefined
    },
  ): Promise<PersonMemoriesResult> {
    const stored = await this.repository.listForPerson({
      viewerUserId,
      accountId,
      personId,
      sharedBy: query.sharedBy,
      limit: query.limit,
      cursor: query.cursor,
    })
    if (stored === null) {
      throw new AppError('NOT_FOUND', { resource: 'person' })
    }
    const cards = await this.presentCards(stored.items.map((item) => item.card))
    const otherOwnerIds = stored.items
      .map((item) => item.owner.userId)
      .filter((id) => id !== '' && id !== viewerUserId)
    const overrides = await this.identityResolver.findOverridesByAccount(accountId, otherOwnerIds)
    const resolvedOwners = stored.items.map((item) =>
      item.owner.userId === viewerUserId
        ? { displayName: item.owner.displayName, avatarPath: item.owner.avatarPath }
        : applyViewerOverride(item.owner, overrides.get(item.owner.userId)),
    )
    const ownerAvatarPaths = resolvedOwners
      .map((owner) => owner.avatarPath)
      .filter((path): path is string => path !== null)
    const signedOwnerAvatars = await this.avatarsStorage.createSignedReadUrls(
      ownerAvatarPaths,
      AVATAR_READ_URL_TTL_SECONDS,
    )
    return {
      items: stored.items.flatMap((item, index) => {
        const card = cards[index]
        const resolvedOwner = resolvedOwners[index]
        if (card === undefined || resolvedOwner === undefined) {
          return []
        }
        return [
          {
            card,
            sharedBy: item.sharedBy,
            owner: {
              userId: item.owner.userId,
              displayName: resolvedOwner.displayName,
              avatarUrl:
                resolvedOwner.avatarPath === null
                  ? null
                  : (signedOwnerAvatars.get(resolvedOwner.avatarPath) ?? null),
            },
          },
        ]
      }),
      counts: stored.counts,
      nextCursor: stored.nextCursor,
    }
  }

  async listInFolder(
    userId: string,
    folderId: string,
    query: {
      readonly sort: MemoriesSortMode
      readonly limit: number
      readonly cursor?: string | undefined
    },
  ): Promise<ListMemoriesResult> {
    const access = await this.accessResolver.resolveFolder(userId, folderId)
    if (access === null) {
      throw new AppError('NOT_FOUND', { resource: 'folder' })
    }
    const stored = await this.repository.listByAccount({
      accountId: access.accountId,
      sort: query.sort,
      limit: query.limit,
      cursor: query.cursor,
      folderIds: [folderId],
      includeFolderPath: false,
      includeOwnerAccess: access.role === 'owner',
    })
    return {
      items: await this.presentCards(stored.items),
      nextCursor: stored.nextCursor,
    }
  }

  async getById(userId: string, memoryId: string, viewerAccountId?: string): Promise<MemoryDetail> {
    const access = await this.accessResolver.resolveMemory(userId, memoryId)
    if (access === null) {
      throw new AppError('NOT_FOUND', { resource: 'memory' })
    }
    const isOwner = access.role === 'owner'
    const stored = await this.repository.findDetailById(memoryId, userId, isOwner)
    if (stored === null) {
      throw new AppError('NOT_FOUND', { resource: 'memory' })
    }
    const chain = await this.accessResolver.getFolderChainRootToLeaf(stored.folder.id)
    const breadcrumbs = this.sliceBreadcrumbs(chain, isOwner, access.highestAccessibleFolderId)
    return this.presentDetail(stored, breadcrumbs, access.role, userId, viewerAccountId)
  }

  async create(
    callerUserId: string,
    accountId: string,
    input: CreateMemoryInput,
  ): Promise<MemoryDetail> {
    if (input.happenedAt !== null && isFutureDateOnly(input.happenedAt, this.now())) {
      throw new AppError('VALIDATION_ERROR', {
        fields: [{ field: 'body.happenedAt', message: 'The date cannot be in the future.' }],
      })
    }
    const outcome = await this.repository.create({
      accountId,
      createdByUserId: callerUserId,
      folderId: input.folderId,
      title: input.title,
      description: input.description,
      happenedAt: input.happenedAt,
      place: input.place,
      mentionPersonIds: [...new Set(input.mentionPersonIds)],
    })
    switch (outcome.status) {
      case 'created':
        return this.getById(callerUserId, outcome.memoryId, accountId)
      case 'folder_not_found':
        throw new AppError('NOT_FOUND', { resource: 'folder' })
      case 'invalid_mentions':
        throw new AppError('VALIDATION_ERROR', {
          fields: [
            {
              field: 'body.mentionPersonIds',
              message: 'One or more mentioned persons do not belong to your account.',
            },
          ],
        })
    }
  }

  async update(
    callerUserId: string,
    accountId: string,
    memoryId: string,
    input: UpdateMemoryInput,
  ): Promise<MemoryDetail> {
    await this.assertOwnerAccess(callerUserId, memoryId)
    if (
      input.happenedAt !== undefined &&
      input.happenedAt !== null &&
      isFutureDateOnly(input.happenedAt, this.now())
    ) {
      throw new AppError('VALIDATION_ERROR', {
        fields: [{ field: 'body.happenedAt', message: 'The date cannot be in the future.' }],
      })
    }
    const outcome = await this.repository.update(accountId, memoryId, input)
    switch (outcome.status) {
      case 'updated':
        return this.getById(callerUserId, memoryId, accountId)
      case 'not_found':
        throw new AppError('NOT_FOUND', { resource: 'memory' })
      case 'folder_not_found':
        throw new AppError('NOT_FOUND', { resource: 'folder' })
    }
  }

  async remove(callerUserId: string, accountId: string, memoryId: string): Promise<void> {
    await this.assertOwnerAccess(callerUserId, memoryId)
    const outcome = await this.repository.remove(accountId, memoryId)
    if (outcome.status === 'not_found') {
      throw new AppError('NOT_FOUND', { resource: 'memory' })
    }
    for (const storageKey of outcome.storageKeys) {
      await this.memoriesStorage.delete(storageKey)
    }
  }

  async replaceMentions(
    callerUserId: string,
    accountId: string,
    memoryId: string,
    personIds: readonly string[],
  ): Promise<{ readonly mentions: readonly MemoryMention[] }> {
    await this.assertOwnerAccess(callerUserId, memoryId)
    const outcome = await this.repository.replaceMentions(accountId, memoryId, [
      ...new Set(personIds),
    ])
    switch (outcome.status) {
      case 'updated': {
        const avatarPaths = outcome.mentions.flatMap((m) =>
          m.avatarPath === null ? [] : [m.avatarPath],
        )
        const signed = await this.avatarsStorage.createSignedReadUrls(
          avatarPaths,
          AVATAR_READ_URL_TTL_SECONDS,
        )
        return {
          mentions: outcome.mentions.map((mention) => ({
            personId: mention.personId,
            displayName: mention.displayName,
            avatarUrl:
              mention.avatarPath === null ? null : (signed.get(mention.avatarPath) ?? null),
          })),
        }
      }
      case 'not_found':
        throw new AppError('NOT_FOUND', { resource: 'memory' })
      case 'invalid_mentions':
        throw new AppError('VALIDATION_ERROR', {
          fields: [
            {
              field: 'body.personIds',
              message: 'One or more mentioned persons do not belong to your account.',
            },
          ],
        })
    }
  }

  async setCover(
    callerUserId: string,
    accountId: string,
    memoryId: string,
    mediaId: string | null,
  ): Promise<{ readonly cover: MemoryCover | null }> {
    await this.assertOwnerAccess(callerUserId, memoryId)
    const outcome = await this.repository.setCover(accountId, memoryId, mediaId)
    switch (outcome.status) {
      case 'updated': {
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
        throw new AppError('NOT_FOUND', { resource: 'memory' })
      case 'invalid_cover':
        throw new AppError('INVALID_COVER')
    }
  }

  private async assertOwnerAccess(userId: string, memoryId: string): Promise<void> {
    const access = await this.accessResolver.resolveMemory(userId, memoryId)
    if (access === null) {
      throw new AppError('NOT_FOUND', { resource: 'memory' })
    }
    if (access.role !== 'owner') {
      throw new AppError('FORBIDDEN')
    }
  }

  private sliceBreadcrumbs(
    chain: readonly { readonly id: string; readonly name: string }[],
    isOwner: boolean,
    highestAccessibleFolderId: string | null,
  ): readonly { readonly id: string; readonly name: string }[] {
    if (isOwner) {
      return chain.map((node) => ({ id: node.id, name: node.name }))
    }
    if (highestAccessibleFolderId === null) {
      return []
    }
    const index = chain.findIndex((node) => node.id === highestAccessibleFolderId)
    const slice = index === -1 ? [] : chain.slice(index)
    return slice.map((node) => ({ id: node.id, name: node.name }))
  }

  private async presentCards(items: readonly StoredMemoryCard[]): Promise<readonly MemoryCard[]> {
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
      title: item.title,
      excerpt: buildMemoryExcerpt(item.description),
      happenedAt: item.happenedAt,
      happenedAtIsEstimated: item.happenedAt === null,
      place: item.place,
      folder: item.folder,
      cover:
        item.cover === null
          ? null
          : {
              mediaId: item.cover.mediaId,
              url: signedCovers.get(item.cover.storageKey) ?? null,
              isAuto: item.cover.isAuto,
            },
      counts: item.counts,
      access:
        item.access === null
          ? null
          : {
              mode: item.access.mode,
              peopleCount: item.access.peopleCount,
              preview: item.access.preview.map((person) => ({
                displayName: person.displayName,
                avatarUrl:
                  person.avatarPath === null
                    ? null
                    : (signedAvatars.get(person.avatarPath) ?? null),
              })),
            },
      createdAt: item.createdAt,
    }))
  }

  private async presentDetail(
    stored: StoredMemoryDetail,
    breadcrumbs: readonly { readonly id: string; readonly name: string }[],
    role: 'owner' | 'contribute' | 'comment',
    viewerUserId: string,
    viewerAccountId?: string,
  ): Promise<MemoryDetail> {
    const isOwner = role === 'owner'
    const candidateUserIds: string[] = []
    if (stored.owner.userId !== viewerUserId) {
      candidateUserIds.push(stored.owner.userId)
    }
    for (const person of stored.likes.preview) {
      if (person.userId !== viewerUserId) {
        candidateUserIds.push(person.userId)
      }
    }
    for (const contrib of stored.contributions) {
      if (contrib.user.userId !== viewerUserId) {
        candidateUserIds.push(contrib.user.userId)
      }
    }
    const overrides =
      viewerAccountId === undefined
        ? EMPTY_VIEWER_OVERRIDES
        : await this.identityResolver.findOverridesByAccount(viewerAccountId, candidateUserIds)

    const resolvedOwner =
      stored.owner.userId === viewerUserId
        ? { displayName: stored.owner.displayName, avatarPath: stored.owner.avatarPath }
        : applyViewerOverride(stored.owner, overrides.get(stored.owner.userId))

    const resolvedLikesPreview = stored.likes.preview.map((person) =>
      person.userId === viewerUserId
        ? { displayName: person.displayName, avatarPath: person.avatarPath }
        : applyViewerOverride(person, overrides.get(person.userId)),
    )

    const resolvedContributions = stored.contributions.map((contrib) => {
      const identity =
        contrib.user.userId === viewerUserId
          ? { displayName: contrib.user.displayName, avatarPath: contrib.user.avatarPath }
          : applyViewerOverride(contrib.user, overrides.get(contrib.user.userId))
      return {
        ...contrib,
        user: {
          userId: contrib.user.userId,
          displayName: identity.displayName,
          avatarPath: identity.avatarPath,
        },
      }
    })

    const avatarPaths: string[] = []
    if (resolvedOwner.avatarPath !== null) {
      avatarPaths.push(resolvedOwner.avatarPath)
    }
    for (const person of resolvedLikesPreview) {
      if (person.avatarPath !== null) {
        avatarPaths.push(person.avatarPath)
      }
    }
    for (const contrib of resolvedContributions) {
      if (contrib.user.avatarPath !== null) {
        avatarPaths.push(contrib.user.avatarPath)
      }
    }
    if (isOwner) {
      for (const mention of stored.mentions) {
        if (mention.avatarPath !== null) {
          avatarPaths.push(mention.avatarPath)
        }
      }
      if (stored.access !== null) {
        for (const person of stored.access.preview) {
          if (person.avatarPath !== null) {
            avatarPaths.push(person.avatarPath)
          }
        }
      }
    }
    const [coverUrl, signedAvatars] = await Promise.all([
      stored.cover === null
        ? Promise.resolve(null)
        : this.memoriesStorage.createSignedReadUrl(
            stored.cover.storageKey,
            MEDIA_READ_URL_TTL_SECONDS,
          ),
      this.avatarsStorage.createSignedReadUrls(avatarPaths, AVATAR_READ_URL_TTL_SECONDS),
    ])
    const resolveAvatar = (path: string | null): string | null =>
      path === null ? null : (signedAvatars.get(path) ?? null)

    return {
      id: stored.id,
      title: stored.title,
      description: stored.description,
      happenedAt: stored.happenedAt,
      place: stored.place,
      folder: stored.folder,
      breadcrumbs,
      owner: {
        userId: stored.owner.userId,
        displayName: resolvedOwner.displayName,
        username: stored.owner.username,
        avatarUrl: resolveAvatar(resolvedOwner.avatarPath),
      },
      cover:
        stored.cover === null
          ? null
          : { mediaId: stored.cover.mediaId, url: coverUrl, isAuto: stored.cover.isAuto },
      mentions: isOwner
        ? stored.mentions.map((mention) => ({
            personId: mention.personId,
            displayName: mention.displayName,
            avatarUrl: resolveAvatar(mention.avatarPath),
          }))
        : null,
      counts: stored.counts,
      likes: {
        likedByMe: stored.likes.likedByMe,
        preview: resolvedLikesPreview.map((person) => ({
          displayName: person.displayName,
          avatarUrl: resolveAvatar(person.avatarPath),
        })),
      },
      contributions: resolvedContributions.map((contrib) => ({
        user: {
          userId: contrib.user.userId,
          displayName: contrib.user.displayName,
          avatarUrl: resolveAvatar(contrib.user.avatarPath),
        },
        photos: contrib.photos,
        videos: contrib.videos,
        audios: contrib.audios,
      })),
      storageBytes: isOwner ? stored.storageBytes : null,
      access:
        isOwner && stored.access !== null
          ? {
              inherited: stored.access.inherited,
              direct: stored.access.direct,
              peopleCount: stored.access.peopleCount,
              preview: stored.access.preview.map((person) => ({
                displayName: person.displayName,
                avatarUrl: resolveAvatar(person.avatarPath),
              })),
            }
          : null,
      viewer: viewerPermissionsForMemory(role),
      createdAt: stored.createdAt,
      updatedAt: stored.updatedAt,
    }
  }
}
