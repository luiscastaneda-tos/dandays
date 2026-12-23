import type { paths } from '@/lib/api/schema'

export type FolderListData =
  paths['/api/v1/folders']['get']['responses'][200]['content']['application/json']
export type FolderSummary = FolderListData['items'][number]
export type FolderDetail =
  paths['/api/v1/folders/{folderId}']['get']['responses'][200]['content']['application/json']
export type CoverMedia = NonNullable<FolderDetail['cover']>
export type FolderCoverOptionsData =
  paths['/api/v1/folders/{folderId}/cover-options']['get']['responses'][200]['content']['application/json']
export type CoverOptionItem = FolderCoverOptionsData['items'][number]

export type MemoriesListData =
  paths['/api/v1/memories']['get']['responses'][200]['content']['application/json']
export type MemorySummary = MemoriesListData['items'][number]
export type MemoryYearsData =
  paths['/api/v1/memories/years']['get']['responses'][200]['content']['application/json']
export type MemoryYearItem = MemoryYearsData['items'][number]

export type MemoryDetail =
  paths['/api/v1/memories/{memoryId}']['get']['responses'][200]['content']['application/json']
export type MemoryCardAccessSummary = NonNullable<MemorySummary['access']>
export type ReactionKind = NonNullable<LikeStateData['myReaction']>
export type ReactionCounts = LikeStateData['reactionCounts']

export type MemoryDetailAccessSummary = NonNullable<MemoryDetail['access']>
export type FolderAccessSummary = NonNullable<FolderDetail['access']>

export type MediaListData =
  paths['/api/v1/memories/{memoryId}/media']['get']['responses'][200]['content']['application/json']
export type MediaItem = MediaListData['items'][number]
export type MediaUploadBatchResponse =
  paths['/api/v1/memories/{memoryId}/media/uploads']['post']['responses'][201]['content']['application/json']
export type MediaUploadTicket = MediaUploadBatchResponse['items'][number]
export type MediaCompleteResponse =
  paths['/api/v1/media/{mediaId}/complete']['post']['responses'][200]['content']['application/json']

export type CommentsListData =
  paths['/api/v1/memories/{memoryId}/comments']['get']['responses'][200]['content']['application/json']
export type CommentItem = CommentsListData['items'][number]

export type LikeStateData =
  paths['/api/v1/memories/{memoryId}/like']['put']['responses'][200]['content']['application/json']
export type LikesListData =
  paths['/api/v1/memories/{memoryId}/likes']['get']['responses'][200]['content']['application/json']
export type LikePersonItem = LikesListData['items'][number]

export type FolderAccessData =
  paths['/api/v1/folders/{folderId}/access']['get']['responses'][200]['content']['application/json']
export type MemoryAccessData =
  paths['/api/v1/memories/{memoryId}/access']['get']['responses'][200]['content']['application/json']
export type MemoryViewMode = MemoryAccessData['viewMode']
export type MemoryUploadMode = MemoryAccessData['uploadMode']
export type MemoryAccessGrantInput = { personId: string } | { tagId: string }
export type MemoryPrivacyInput = {
  viewMode: MemoryViewMode
  uploadMode: MemoryUploadMode
  viewGrants: MemoryAccessGrantInput[]
  uploadGrants: MemoryAccessGrantInput[]
  public: boolean
}
export type DirectGrantItem = FolderAccessData['direct'][number]
export type InheritedGrantItem = FolderAccessData['inherited'][number]
export type GrantTargetItem = DirectGrantItem['target']
export type MemoryPrivacyDraft = {
  viewMode: MemoryViewMode
  uploadMode: MemoryUploadMode
  viewGrants: GrantTargetItem[]
  uploadGrants: GrantTargetItem[]
  public: boolean
}

export type SharedGroupsData =
  paths['/api/v1/shared']['get']['responses'][200]['content']['application/json']
export type SharedOwnerGroup = SharedGroupsData['groups'][number]
export type SharedItemEntry = SharedOwnerGroup['items'][number]
export type SharedByOwnerData =
  paths['/api/v1/shared/{ownerUserId}']['get']['responses'][200]['content']['application/json']

export type MemorySort = 'recent' | 'happened'

export type FolderOption = {
  id: string
  name: string
  parentId: string | null
  depth: number
  access: FolderAccessSummary | null
}

export type PersonChoice = {
  id: string
  displayName: string
  avatarUrl: string | null
}

export type ShareCandidate =
  | {
      type: 'person'
      id: string
      displayName: string
      avatarUrl: string | null
      linked: boolean
    }
  | {
      type: 'tag'
      id: string
      name: string
      personCount: number
      linkedCount: number
    }

export type OnThisDayData =
  paths['/api/v1/memories/on-this-day']['get']['responses'][200]['content']['application/json']

export type OnThisDayItem = OnThisDayData['items'][number]

export type SearchScope = 'all' | 'mine' | 'shared'
export type SearchResponseData =
  paths['/api/v1/search']['get']['responses'][200]['content']['application/json']
export type SearchFolderItem = SearchResponseData['folders']['items'][number]
export type SearchMemoryItem = SearchResponseData['memories']['items'][number]
export type SearchMatch = NonNullable<SearchMemoryItem['match']>

export type MemoryPublicLinkResponse =
  paths['/api/v1/memories/{memoryId}/public-link']['get']['responses'][200]['content']['application/json']
export type MemoryPublicLink = NonNullable<MemoryPublicLinkResponse['link']>
export type PublicLinkAccessMode = MemoryPublicLink['accessMode']
