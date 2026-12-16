import type {
  ListLikesQuery,
  SetLikeRepositoryResult,
  StoredListLikesResult,
} from './reactions.service'

export interface ReadyMediaReactionTarget {
  readonly memoryId: string
  readonly uploadedByUserId: string
}

export interface ReactionsRepository {
  findReadyMediaTarget(mediaId: string): Promise<ReadyMediaReactionTarget | null>
  listAccountMemberIds(accountId: string): Promise<readonly string[]>
  setMemoryLike(memoryId: string, userId: string, liked: boolean): Promise<SetLikeRepositoryResult>
  setMediaLike(
    memoryId: string,
    mediaId: string,
    userId: string,
    liked: boolean,
  ): Promise<SetLikeRepositoryResult>
  listLikes(memoryId: string, query: ListLikesQuery): Promise<StoredListLikesResult>
}
