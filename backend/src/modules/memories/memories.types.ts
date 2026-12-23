import type { MemoryViewerPermissions } from '../../shared/access/access-policy'
import {
  MEMORY_EMOTIONS,
  MEMORY_EMOTIONS_MAX_COUNT,
  type MemoryEmotion,
} from '../../shared/memories/emotions'
import type { ReactionCountsByKind, ReactionKindValue } from '../../shared/reactions/reaction-kinds'
import type { OnThisDayEmptyReason, OnThisDayMatch } from './on-this-day'

export { MEMORY_EMOTIONS, MEMORY_EMOTIONS_MAX_COUNT }
export type { MemoryEmotion }

export const MEMORY_TITLE_MAX_LENGTH = 120
export const MEMORY_DESCRIPTION_MAX_LENGTH = 5000
export const MEMORY_PLACE_MAX_LENGTH = 200
export const MEMORY_MENTIONS_MAX_COUNT = 50
export const MEMORY_PRIVACY_MAX_GRANTS = 100
export const MEMORIES_DEFAULT_LIMIT = 20
export const MEMORIES_MAX_LIMIT = 50

export type MemoriesSortMode = 'recent' | 'happened'
export type MemoryAccessMode = 'private' | 'shared' | 'inherited' | 'collab'
export type MemoryViewMode = 'only_me' | 'inherit' | 'contacts' | 'selected'
export type MemoryUploadMode = 'only_me' | 'inherit' | 'contacts' | 'selected'

export type MemoryPrivacyTargetInput =
  | { readonly personId: string; readonly tagId?: undefined }
  | { readonly tagId: string; readonly personId?: undefined }

export type MemoryPrivacyGrantInput =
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

export interface CreateMemoryPrivacyInput {
  readonly viewMode: MemoryViewMode
  readonly uploadMode: MemoryUploadMode
  readonly viewGrants: readonly MemoryPrivacyTargetInput[]
  readonly uploadGrants: readonly MemoryPrivacyTargetInput[]
  readonly public: boolean
}

export interface StoredMemoryCover {
  readonly mediaId: string | null
  readonly storageKey: string
  readonly isAuto: boolean
}

export interface MemoryCover {
  readonly mediaId: string | null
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

export interface StoredMemoryOwner {
  readonly userId: string
  readonly displayName: string
  readonly avatarPath: string | null
}

export interface MemoryOwner {
  readonly userId: string
  readonly displayName: string
  readonly avatarUrl: string | null
}

export interface StoredMemoryWithOwner {
  readonly card: StoredMemoryCard
  readonly owner: StoredMemoryOwner
}

export interface OnThisDayQuery {
  readonly date: string
  readonly exclude?: string | undefined
}

export interface OnThisDayItem {
  readonly card: MemoryCard
  readonly yearsAgo: number
  readonly isMine: boolean
  readonly owner: MemoryOwner
}

export interface OnThisDayResult {
  readonly match: OnThisDayMatch
  readonly emptyReason: OnThisDayEmptyReason | null
  readonly items: readonly OnThisDayItem[]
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
  readonly viewMode: MemoryViewMode
  readonly uploadMode: MemoryUploadMode
  readonly isPublic: boolean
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
  readonly viewMode: MemoryViewMode
  readonly uploadMode: MemoryUploadMode
  readonly isPublic: boolean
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
  readonly emotions: readonly MemoryEmotion[]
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
    readonly myReaction: ReactionKindValue | null
    readonly reactionCounts: ReactionCountsByKind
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
  readonly emotions: readonly MemoryEmotion[]
  readonly folder: { readonly id: string; readonly name: string | null }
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
    readonly myReaction: ReactionKindValue | null
    readonly reactionCounts: ReactionCountsByKind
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
  readonly emotions: readonly MemoryEmotion[]
  readonly mentionPersonIds: readonly string[]
  readonly privacy?: CreateMemoryPrivacyInput | undefined
}

export interface UpdateMemoryInput {
  readonly folderId?: string | undefined
  readonly title?: string | undefined
  readonly description?: string | null | undefined
  readonly happenedAt?: string | null | undefined
  readonly place?: string | null | undefined
  readonly emotions?: readonly MemoryEmotion[] | undefined
}

export interface CreateMemoryCoverUploadUrlInput {
  readonly contentType: string
  readonly sizeBytes: number
}

export interface MemoryCoverUploadUrlResult {
  readonly uploadUrl: string
  readonly storageKey: string
  readonly expiresIn: number
}

export interface SetMemoryCoverInput {
  readonly mediaId?: string | null | undefined
  readonly storageKey?: string | null | undefined
}

export type CreateMemoryOutcome =
  | {
      readonly status: 'created'
      readonly memoryId: string
      readonly newlySharedUserIds?: readonly string[]
      readonly newlyCollabUserIds?: readonly string[]
    }
  | { readonly status: 'folder_not_found' }
  | { readonly status: 'invalid_mentions' }
  | { readonly status: 'invalid_privacy_targets' }

export type UpdateMemoryOutcome =
  | { readonly status: 'updated' }
  | { readonly status: 'not_found' }
  | { readonly status: 'folder_not_found' }

export type ReplaceMentionsOutcome =
  | { readonly status: 'updated'; readonly mentions: readonly StoredMemoryMention[] }
  | { readonly status: 'not_found' }
  | { readonly status: 'invalid_mentions' }

export type SetMemoryCoverOutcome =
  | {
      readonly status: 'updated'
      readonly cover: StoredMemoryCover | null
      readonly previousCoverStorageKey: string | null
    }
  | { readonly status: 'not_found' }
  | { readonly status: 'invalid_cover' }

export type RemoveMemoryOutcome =
  | { readonly status: 'deleted'; readonly storageKeys: readonly string[] }
  | { readonly status: 'not_found' }
