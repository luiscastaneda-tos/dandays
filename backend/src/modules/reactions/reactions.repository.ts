import type { ReactionKindValue } from '../../shared/reactions/reaction-kinds'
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
  setMemoryReaction(
    memoryId: string,
    userId: string,
    kind: ReactionKindValue | null,
  ): Promise<SetLikeRepositoryResult>
  setMediaReaction(
    memoryId: string,
    mediaId: string,
    userId: string,
    kind: ReactionKindValue | null,
  ): Promise<SetLikeRepositoryResult>
  listLikes(memoryId: string, query: ListLikesQuery): Promise<StoredListLikesResult>
}
