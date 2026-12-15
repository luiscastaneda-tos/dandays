import type {
  LikeStateResult,
  ListLikesQuery,
  ListLikesResult,
  ReactionsService,
} from './reactions.service'

export class ReactionsController {
  constructor(private readonly service: ReactionsService) {}

  likeMemory(userId: string, memoryId: string): Promise<LikeStateResult> {
    return this.service.setMemoryLike(userId, memoryId, true)
  }

  unlikeMemory(userId: string, memoryId: string): Promise<LikeStateResult> {
    return this.service.setMemoryLike(userId, memoryId, false)
  }

  likeMedia(userId: string, mediaId: string): Promise<LikeStateResult> {
    return this.service.setMediaLike(userId, mediaId, true)
  }

  unlikeMedia(userId: string, mediaId: string): Promise<LikeStateResult> {
    return this.service.setMediaLike(userId, mediaId, false)
  }

  listLikes(
    userId: string,
    accountId: string,
    memoryId: string,
    query: ListLikesQuery,
  ): Promise<ListLikesResult> {
    return this.service.listLikes(userId, memoryId, query, accountId)
  }
}
