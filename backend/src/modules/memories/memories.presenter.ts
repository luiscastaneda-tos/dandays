import { viewerPermissionsForMemory } from '../../shared/access/access-policy'
import {
  applyViewerOverride,
  EMPTY_VIEWER_OVERRIDES,
  type ViewerIdentityResolver,
} from '../../shared/persons/viewer-identity-resolver'
import { AVATAR_READ_URL_TTL_SECONDS } from '../../shared/storage/avatar'
import type { FileStorage } from '../../shared/storage/file-storage'
import { buildMemoryExcerpt, MEDIA_READ_URL_TTL_SECONDS } from '../../shared/storage/media-rules'
import type {
  MemoryCard,
  MemoryDetail,
  MemoryOwner,
  StoredMemoryCard,
  StoredMemoryDetail,
  StoredMemoryOwner,
} from './memories.types'

export function sliceMemoryBreadcrumbs(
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

export class MemoriesPresenter {
  constructor(
    private readonly memoriesStorage: FileStorage,
    private readonly avatarsStorage: FileStorage,
    private readonly identityResolver: ViewerIdentityResolver,
  ) {}

  async presentOwners(
    viewerUserId: string,
    accountId: string,
    owners: readonly StoredMemoryOwner[],
  ): Promise<readonly MemoryOwner[]> {
    const otherOwnerIds = owners
      .map((owner) => owner.userId)
      .filter((id) => id !== '' && id !== viewerUserId)
    const overrides = await this.identityResolver.findOverridesByAccount(accountId, otherOwnerIds)
    const resolved = owners.map((owner) =>
      owner.userId === viewerUserId
        ? { displayName: owner.displayName, avatarPath: owner.avatarPath }
        : applyViewerOverride(owner, overrides.get(owner.userId)),
    )
    const signedAvatars = await this.avatarsStorage.createSignedReadUrls(
      resolved.map((owner) => owner.avatarPath).filter((path): path is string => path !== null),
      AVATAR_READ_URL_TTL_SECONDS,
    )
    return owners.map((owner, index) => {
      const entry = resolved[index]
      const avatarPath = entry?.avatarPath ?? null
      return {
        userId: owner.userId,
        displayName: entry?.displayName ?? owner.displayName,
        avatarUrl: avatarPath === null ? null : (signedAvatars.get(avatarPath) ?? null),
      }
    })
  }

  async presentCards(items: readonly StoredMemoryCard[]): Promise<readonly MemoryCard[]> {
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

  async presentDetail(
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
      emotions: stored.emotions,
      folder:
        !isOwner && breadcrumbs.length === 0 ? { id: stored.folder.id, name: null } : stored.folder,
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
        myReaction: stored.likes.myReaction,
        reactionCounts: stored.likes.reactionCounts,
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
              viewMode: stored.access.viewMode,
              uploadMode: stored.access.uploadMode,
              isPublic: stored.access.isPublic,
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
