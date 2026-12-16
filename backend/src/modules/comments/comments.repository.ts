import type {
  CommentDeleteInfo,
  ListCommentsQuery,
  StoredCommentItem,
  StoredListCommentsResult,
} from './comments.service'

export interface ReadyMediaCommentTarget {
  readonly uploadedByUserId: string
}

export interface CommentsRepository {
  listByMemory(memoryId: string, query: ListCommentsQuery): Promise<StoredListCommentsResult>
  findReadyMediaInMemory(memoryId: string, mediaId: string): Promise<ReadyMediaCommentTarget | null>
  listAccountMemberIds(accountId: string): Promise<readonly string[]>
  create(input: {
    readonly memoryId: string
    readonly mediaId: string | null
    readonly authorUserId: string
    readonly body: string
  }): Promise<StoredCommentItem>
  findForDelete(commentId: string): Promise<CommentDeleteInfo | null>
  remove(commentId: string): Promise<void>
}
