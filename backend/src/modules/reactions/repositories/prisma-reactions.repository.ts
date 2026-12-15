import { Prisma, type PrismaClient } from '../../../generated/prisma/client'
import type { ReactionsRepository } from '../reactions.repository'
import type { LikeStateResult, ListLikesQuery, StoredListLikesResult } from '../reactions.service'

function isUniqueViolation(error: unknown): boolean {
  return error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002'
}

export class PrismaReactionsRepository implements ReactionsRepository {
  constructor(private readonly prisma: PrismaClient) {}

  async findReadyMediaMemoryId(mediaId: string): Promise<string | null> {
    const found = await this.prisma.media.findFirst({
      where: { id: mediaId, status: 'ready' },
      select: { memoryId: true },
    })
    return found?.memoryId ?? null
  }

  async setMemoryLike(memoryId: string, userId: string, liked: boolean): Promise<LikeStateResult> {
    if (liked) {
      const existing = await this.prisma.reaction.findFirst({
        where: { memoryId, mediaId: null, userId, kind: 'like' },
        select: { id: true },
      })
      if (existing === null) {
        try {
          await this.prisma.reaction.create({
            data: { memoryId, mediaId: null, userId, kind: 'like' },
          })
        } catch (error) {
          if (!isUniqueViolation(error)) {
            throw error
          }
        }
      }
    } else {
      await this.prisma.reaction.deleteMany({
        where: { memoryId, mediaId: null, userId, kind: 'like' },
      })
    }
    const likeCount = await this.prisma.reaction.count({
      where: { memoryId, mediaId: null, kind: 'like' },
    })
    return { likeCount, likedByMe: liked }
  }

  async setMediaLike(
    memoryId: string,
    mediaId: string,
    userId: string,
    liked: boolean,
  ): Promise<LikeStateResult> {
    if (liked) {
      const existing = await this.prisma.reaction.findFirst({
        where: { memoryId, mediaId, userId, kind: 'like' },
        select: { id: true },
      })
      if (existing === null) {
        try {
          await this.prisma.reaction.create({
            data: { memoryId, mediaId, userId, kind: 'like' },
          })
        } catch (error) {
          if (!isUniqueViolation(error)) {
            throw error
          }
        }
      }
    } else {
      await this.prisma.reaction.deleteMany({
        where: { memoryId, mediaId, userId, kind: 'like' },
      })
    }
    const likeCount = await this.prisma.reaction.count({
      where: { memoryId, mediaId, kind: 'like' },
    })
    return { likeCount, likedByMe: liked }
  }

  async listLikes(memoryId: string, query: ListLikesQuery): Promise<StoredListLikesResult> {
    const rows = await this.prisma.reaction.findMany({
      where: {
        memoryId,
        mediaId: query.mediaId ?? null,
        kind: 'like',
      },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      ...(query.cursor === undefined ? {} : { cursor: { id: query.cursor }, skip: 1 }),
      take: query.limit + 1,
      select: {
        id: true,
        createdAt: true,
        user: { select: { id: true, displayName: true, username: true, avatarPath: true } },
      },
    })
    const hasMore = rows.length > query.limit
    const pageRows = hasMore ? rows.slice(0, query.limit) : rows
    return {
      items: pageRows.map((row) => ({
        id: row.id,
        userId: row.user.id,
        displayName: row.user.displayName,
        username: row.user.username,
        avatarPath: row.user.avatarPath,
        createdAt: row.createdAt.toISOString(),
      })),
      nextCursor: hasMore ? (pageRows.at(-1)?.id ?? null) : null,
    }
  }
}
