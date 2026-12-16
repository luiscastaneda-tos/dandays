import type { PrismaClient } from '../../../generated/prisma/client'
import type { CommentsRepository, ReadyMediaCommentTarget } from '../comments.repository'
import type {
  CommentDeleteInfo,
  ListCommentsQuery,
  StoredCommentItem,
  StoredListCommentsResult,
} from '../comments.service'

function toStoredItem(row: {
  id: string
  body: string
  createdAt: Date
  author: { id: string; displayName: string; avatarPath: string | null }
  media: { id: string; storageKey: string; kind: 'photo' | 'audio' | 'video' } | null
}): StoredCommentItem {
  return {
    id: row.id,
    body: row.body,
    author: {
      userId: row.author.id,
      displayName: row.author.displayName,
      avatarPath: row.author.avatarPath,
    },
    media:
      row.media === null
        ? null
        : {
            id: row.media.id,
            storageKey: row.media.storageKey,
            kind: row.media.kind,
          },
    createdAt: row.createdAt.toISOString(),
  }
}

export class PrismaCommentsRepository implements CommentsRepository {
  constructor(private readonly prisma: PrismaClient) {}

  async listByMemory(
    memoryId: string,
    query: ListCommentsQuery,
  ): Promise<StoredListCommentsResult> {
    const rows = await this.prisma.comment.findMany({
      where: {
        memoryId,
        ...(query.mediaId === undefined ? {} : { mediaId: query.mediaId }),
      },
      orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
      ...(query.cursor === undefined ? {} : { cursor: { id: query.cursor }, skip: 1 }),
      take: query.limit + 1,
      select: {
        id: true,
        body: true,
        createdAt: true,
        author: { select: { id: true, displayName: true, avatarPath: true } },
        media: { select: { id: true, storageKey: true, kind: true } },
      },
    })
    const hasMore = rows.length > query.limit
    const pageRows = hasMore ? rows.slice(0, query.limit) : rows
    return {
      items: pageRows.map(toStoredItem),
      nextCursor: hasMore ? (pageRows.at(-1)?.id ?? null) : null,
    }
  }

  async findReadyMediaInMemory(
    memoryId: string,
    mediaId: string,
  ): Promise<ReadyMediaCommentTarget | null> {
    const found = await this.prisma.media.findFirst({
      where: { id: mediaId, memoryId, status: 'ready' },
      select: { uploadedByUserId: true },
    })
    return found === null ? null : { uploadedByUserId: found.uploadedByUserId }
  }

  async listAccountMemberIds(accountId: string): Promise<readonly string[]> {
    const members = await this.prisma.accountMember.findMany({
      where: { accountId },
      select: { userId: true },
    })
    return members.map((member) => member.userId)
  }

  async create(input: {
    readonly memoryId: string
    readonly mediaId: string | null
    readonly authorUserId: string
    readonly body: string
  }): Promise<StoredCommentItem> {
    const created = await this.prisma.comment.create({
      data: {
        memoryId: input.memoryId,
        mediaId: input.mediaId,
        authorUserId: input.authorUserId,
        body: input.body,
      },
      select: {
        id: true,
        body: true,
        createdAt: true,
        author: { select: { id: true, displayName: true, avatarPath: true } },
        media: { select: { id: true, storageKey: true, kind: true } },
      },
    })
    return toStoredItem(created)
  }

  async findForDelete(commentId: string): Promise<CommentDeleteInfo | null> {
    return await this.prisma.comment.findUnique({
      where: { id: commentId },
      select: { id: true, memoryId: true, authorUserId: true },
    })
  }

  async remove(commentId: string): Promise<void> {
    await this.prisma.comment.delete({ where: { id: commentId } })
  }
}
