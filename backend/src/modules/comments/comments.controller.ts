import type {
  CommentItem,
  CommentsService,
  CreateCommentInput,
  ListCommentsQuery,
  ListCommentsResult,
} from './comments.service'

export class CommentsController {
  constructor(private readonly service: CommentsService) {}

  list(
    userId: string,
    accountId: string,
    memoryId: string,
    query: ListCommentsQuery,
  ): Promise<ListCommentsResult> {
    return this.service.list(userId, memoryId, query, accountId)
  }

  create(
    userId: string,
    accountId: string,
    memoryId: string,
    input: CreateCommentInput,
  ): Promise<CommentItem> {
    return this.service.create(userId, memoryId, input, accountId)
  }

  remove(userId: string, commentId: string): Promise<void> {
    return this.service.remove(userId, commentId)
  }
}
