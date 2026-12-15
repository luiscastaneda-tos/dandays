import type { LikeStateResult, ListLikesQuery, StoredListLikesResult } from './reactions.service'

export interface ReactionsRepository {
  findReadyMediaMemoryId(mediaId: string): Promise<string | null>
  setMemoryLike(memoryId: string, userId: string, liked: boolean): Promise<LikeStateResult>
  setMediaLike(
    memoryId: string,
    mediaId: string,
    userId: string,
    liked: boolean,
  ): Promise<LikeStateResult>
  listLikes(memoryId: string, query: ListLikesQuery): Promise<StoredListLikesResult>
}
