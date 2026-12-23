import { Prisma, type PrismaClient } from '../../../generated/prisma/client'
import {
  createEmptyReactionCounts,
  type ReactionKindValue,
} from '../../../shared/reactions/reaction-kinds'
import type { ReactionsRepository, ReadyMediaReactionTarget } from '../reactions.repository'
import type {
  ListLikesQuery,
  SetLikeRepositoryResult,
  StoredListLikesResult,
} from '../reactions.service'

function isUniqueViolation(error: unknown): boolean {
  return error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002'
}

export class PrismaReactionsRepository implements ReactionsRepository {
  constructor(private readonly prisma: PrismaClient) {}

  async findReadyMediaTarget(mediaId: string): Promise<ReadyMediaReactionTarget | null> {
    const found = await this.prisma.media.findFirst({
      where: { id: mediaId, status: 'ready' },
      select: { memoryId: true, uploadedByUserId: true },
    })
    return found === null
      ? null
      : { memoryId: found.memoryId, uploadedByUserId: found.uploadedByUserId }
  }

  async listAccountMemberIds(accountId: string): Promise<readonly string[]> {
    const members = await this.prisma.accountMember.findMany({
      where: { accountId },
      select: { userId: true },
    })
    return members.map((member) => member.userId)
  }

  setMemoryReaction(
    memoryId: string,
    userId: string,
    kind: ReactionKindValue | null,
  ): Promise<SetLikeRepositoryResult> {
    return this.setReaction(memoryId, null, userId, kind)
  }

  setMediaReaction(
    memoryId: string,
    mediaId: string,
    userId: string,
    kind: ReactionKindValue | null,
  ): Promise<SetLikeRepositoryResult> {
    return this.setReaction(memoryId, mediaId, userId, kind)
  }

  private async setReaction(
    memoryId: string,
    mediaId: string | null,
    userId: string,
    kind: ReactionKindValue | null,
  ): Promise<SetLikeRepositoryResult> {
    let created = false
    if (kind !== null) {
      const existing = await this.prisma.reaction.findFirst({
        where: { memoryId, mediaId, userId },
        select: { id: true, kind: true },
      })
      if (existing === null) {
        try {
          await this.prisma.reaction.create({
            data: { memoryId, mediaId, userId, kind },
          })
          created = true
        } catch (error) {
          if (!isUniqueViolation(error)) {
            throw error
          }
          await this.prisma.reaction.updateMany({
            where: { memoryId, mediaId, userId },
            data: { kind },
          })
        }
      } else if (existing.kind !== kind) {
        await this.prisma.reaction.update({
          where: { id: existing.id },
          data: { kind },
        })
      }
    } else {
      await this.prisma.reaction.deleteMany({
        where: { memoryId, mediaId, userId },
      })
    }
    const grouped = await this.prisma.reaction.groupBy({
      by: ['kind'],
      where: { memoryId, mediaId },
      _count: { _all: true },
    })
    const reactionCounts = createEmptyReactionCounts()
    let likeCount = 0
    for (const row of grouped) {
      reactionCounts[row.kind] = row._count._all
      likeCount += row._count._all
    }
    return {
      likeCount,
      likedByMe: kind !== null,
      myReaction: kind,
      reactionCounts,
      created,
    }
  }

  async listLikes(memoryId: string, query: ListLikesQuery): Promise<StoredListLikesResult> {
    const rows = await this.prisma.reaction.findMany({
      where: {
        memoryId,
        mediaId: query.mediaId ?? null,
        ...(query.kind === undefined ? {} : { kind: query.kind }),
      },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      ...(query.cursor === undefined ? {} : { cursor: { id: query.cursor }, skip: 1 }),
      take: query.limit + 1,
      select: {
        id: true,
        kind: true,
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
        kind: row.kind,
        createdAt: row.createdAt.toISOString(),
      })),
      nextCursor: hasMore ? (pageRows.at(-1)?.id ?? null) : null,
    }
  }
}
