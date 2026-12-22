export const SEARCH_QUERY_MIN_LENGTH = 2
export const SEARCH_QUERY_MAX_LENGTH = 80
export const SEARCH_DEFAULT_LIMIT = 20
export const SEARCH_MAX_LIMIT = 50
export const SEARCH_MAX_FOLDERS = 6
export const SEARCH_SNIPPET_MAX_LENGTH = 120

export type SearchScope = 'all' | 'mine' | 'shared'
export type SearchMatchField = 'place' | 'person' | 'description'
export type SearchFolderAccessMode = 'private' | 'shared' | 'inherited'
export type SearchMemoryAccessMode = 'private' | 'shared' | 'inherited' | 'collab'

export interface SearchMatch {
  readonly field: SearchMatchField
  readonly text: string
}

export interface StoredSearchCover {
  readonly mediaId: string | null
  readonly storageKey: string
  readonly isAuto: boolean
}

export interface SearchCover {
  readonly mediaId: string | null
  readonly url: string | null
  readonly isAuto: boolean
}

export interface StoredSearchPreviewPerson {
  readonly displayName: string
  readonly avatarPath: string | null
}

export interface SearchPreviewPerson {
  readonly displayName: string
  readonly avatarUrl: string | null
}

export interface StoredSearchOwner {
  readonly userId: string
  readonly displayName: string
  readonly username: string
  readonly avatarPath: string | null
  readonly myLabel: string | null
}

export interface SearchOwner {
  readonly userId: string
  readonly displayName: string
  readonly username: string
  readonly avatarUrl: string | null
  readonly myLabel: string | null
}

export interface StoredSearchFolderAccess {
  readonly mode: SearchFolderAccessMode
  readonly inheritsAccess: boolean
  readonly peopleCount: number
  readonly preview: readonly StoredSearchPreviewPerson[]
}

export interface SearchFolderAccess {
  readonly mode: SearchFolderAccessMode
  readonly inheritsAccess: boolean
  readonly peopleCount: number
  readonly preview: readonly SearchPreviewPerson[]
}

export interface StoredSearchMemoryAccess {
  readonly mode: SearchMemoryAccessMode
  readonly peopleCount: number
  readonly preview: readonly StoredSearchPreviewPerson[]
}

export interface SearchMemoryAccess {
  readonly mode: SearchMemoryAccessMode
  readonly peopleCount: number
  readonly preview: readonly SearchPreviewPerson[]
}

export interface SearchMemoryCounts {
  readonly photos: number
  readonly videos: number
  readonly audios: number
  readonly comments: number
  readonly likes: number
}

export interface StoredSearchFolderItem {
  readonly id: string
  readonly name: string
  readonly parent: { readonly id: string; readonly name: string } | null
  readonly memoryCount: number
  readonly folderCount: number
  readonly cover: StoredSearchCover | null
  readonly isMine: boolean
  readonly owner: StoredSearchOwner | null
  readonly access: StoredSearchFolderAccess | null
}

export interface SearchFolderItem {
  readonly id: string
  readonly name: string
  readonly parent: { readonly id: string; readonly name: string } | null
  readonly memoryCount: number
  readonly folderCount: number
  readonly cover: SearchCover | null
  readonly isMine: boolean
  readonly owner: SearchOwner | null
  readonly access: SearchFolderAccess | null
}

export interface StoredSearchMemoryCard {
  readonly id: string
  readonly title: string
  readonly description: string | null
  readonly happenedAt: string | null
  readonly place: string | null
  readonly folder: { readonly id: string; readonly path: string | null }
  readonly cover: StoredSearchCover | null
  readonly counts: SearchMemoryCounts
  readonly access: StoredSearchMemoryAccess | null
  readonly createdAt: string
}

export interface SearchMemoryCard {
  readonly id: string
  readonly title: string
  readonly excerpt: string | null
  readonly happenedAt: string | null
  readonly happenedAtIsEstimated: boolean
  readonly place: string | null
  readonly folder: { readonly id: string; readonly path: string | null }
  readonly cover: SearchCover | null
  readonly counts: SearchMemoryCounts
  readonly access: SearchMemoryAccess | null
  readonly createdAt: string
}

export interface StoredSearchMemoryItem {
  readonly card: StoredSearchMemoryCard
  readonly isMine: boolean
  readonly owner: StoredSearchOwner | null
  readonly match: SearchMatch | null
}

export interface SearchMemoryItem {
  readonly card: SearchMemoryCard
  readonly isMine: boolean
  readonly owner: SearchOwner | null
  readonly match: SearchMatch | null
}

export interface SearchQueryInput {
  readonly query: string
  readonly scope: SearchScope
  readonly limit: number
  readonly cursor?: string | undefined
}

export interface StoredSearchResult {
  readonly folders: {
    readonly items: readonly StoredSearchFolderItem[]
    readonly hasMore: boolean
  }
  readonly memories: {
    readonly items: readonly StoredSearchMemoryItem[]
    readonly nextCursor: string | null
  }
  readonly otherScopeHasResults: boolean
}

export interface SearchResult {
  readonly query: string
  readonly scope: SearchScope
  readonly folders: {
    readonly items: readonly SearchFolderItem[]
    readonly hasMore: boolean
  }
  readonly memories: {
    readonly items: readonly SearchMemoryItem[]
    readonly nextCursor: string | null
  }
  readonly otherScopeHasResults: boolean
}
