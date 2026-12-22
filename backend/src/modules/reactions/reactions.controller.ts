import type { ReactionKindValue } from '../../shared/reactions/reaction-kinds'
import type {
  LikeStateResult,
  ListLikesQuery,
  ListLikesResult,
  ReactionsService,
} from './reactions.service'

export class ReactionsController {
  constructor(private readonly service: ReactionsService) {}

  likeMemory(
    userId: string,
    memoryId: string,
    kind: ReactionKindValue = 'like',
  ): Promise<LikeStateResult> {
    return this.service.setMemoryReaction(userId, memoryId, kind)
  }

  unlikeMemory(userId: string, memoryId: string): Promise<LikeStateResult> {
    return this.service.setMemoryReaction(userId, memoryId, null)
  }

  likeMedia(
    userId: string,
    mediaId: string,
    kind: ReactionKindValue = 'like',
  ): Promise<LikeStateResult> {
    return this.service.setMediaReaction(userId, mediaId, kind)
  }

  unlikeMedia(userId: string, mediaId: string): Promise<LikeStateResult> {
    return this.service.setMediaReaction(userId, mediaId, null)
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
