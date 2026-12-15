import type { PrismaClient } from '../../../generated/prisma/client'
import type {
  CreatePendingBatchParams,
  ListReadyMediaParams,
  MarkMediaReadyResult,
  MediaRepository,
  StoredListMediaResult,
} from '../media.repository'
import type { StoredMediaGalleryItem } from '../media.service'

export class PrismaMediaRepository implements MediaRepository {
  constructor(private readonly prisma: PrismaClient) {}

  async listReadyByMemory(params: ListReadyMediaParams): Promise<StoredListMediaResult> {
    const [memory, rows] = await Promise.all([
      this.prisma.memory.findUnique({
        where: { id: params.memoryId },
        select: { coverMediaId: true },
      }),
      this.prisma.media.findMany({
        where: { memoryId: params.memoryId, status: 'ready' },
        orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
        ...(params.cursor === undefined ? {} : { cursor: { id: params.cursor }, skip: 1 }),
        take: params.limit + 1,
        select: {
          id: true,
          memoryId: true,
          kind: true,
          storageKey: true,
          sizeBytes: true,
          status: true,
          createdAt: true,
          uploadedBy: {
            select: { id: true, displayName: true, avatarPath: true },
          },
          reactions: {
            where: { userId: params.viewerUserId },
            select: { id: true },
            take: 1,
          },
          _count: {
            select: { comments: true, reactions: true },
          },
        },
      }),
    ])
    const hasMore = rows.length > params.limit
    const pageRows = hasMore ? rows.slice(0, params.limit) : rows
    let effectiveCoverId = memory?.coverMediaId ?? null
    if (effectiveCoverId === null) {
      const latestPhoto = await this.prisma.media.findFirst({
        where: { memoryId: params.memoryId, kind: 'photo', status: 'ready' },
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
        select: { id: true },
      })
      effectiveCoverId = latestPhoto?.id ?? null
    }
    return {
      items: pageRows.map((row) => ({
        id: row.id,
        memoryId: row.memoryId,
        kind: row.kind,
        storageKey: row.storageKey,
        sizeBytes: Number(row.sizeBytes),
        status: row.status,
        uploadedBy: {
          userId: row.uploadedBy.id,
          displayName: row.uploadedBy.displayName,
          avatarPath: row.uploadedBy.avatarPath,
        },
        isCover: effectiveCoverId !== null && row.id === effectiveCoverId,
        counts: {
          comments: row._count.comments,
          likes: row._count.reactions,
        },
        likedByMe: row.reactions.length > 0,
        createdAt: row.createdAt.toISOString(),
      })),
      nextCursor: hasMore ? (pageRows.at(-1)?.id ?? null) : null,
    }
  }

  async findById(mediaId: string, viewerUserId: string): Promise<StoredMediaGalleryItem | null> {
    const row = await this.prisma.media.findUnique({
      where: { id: mediaId },
      select: {
        id: true,
        memoryId: true,
        kind: true,
        storageKey: true,
        sizeBytes: true,
        status: true,
        createdAt: true,
        memory: { select: { coverMediaId: true } },
        uploadedBy: {
          select: { id: true, displayName: true, avatarPath: true },
        },
        reactions: {
          where: { userId: viewerUserId },
          select: { id: true },
          take: 1,
        },
        _count: {
          select: { comments: true, reactions: true },
        },
      },
    })
    if (row === null) {
      return null
    }
    return {
      id: row.id,
      memoryId: row.memoryId,
      kind: row.kind,
      storageKey: row.storageKey,
      sizeBytes: Number(row.sizeBytes),
      status: row.status,
      uploadedBy: {
        userId: row.uploadedBy.id,
        displayName: row.uploadedBy.displayName,
        avatarPath: row.uploadedBy.avatarPath,
      },
      isCover: row.memory.coverMediaId === row.id,
      counts: {
        comments: row._count.comments,
        likes: row._count.reactions,
      },
      likedByMe: row.reactions.length > 0,
      createdAt: row.createdAt.toISOString(),
    }
  }

  async createPendingBatch(params: CreatePendingBatchParams): Promise<void> {
    await this.prisma.media.createMany({
      data: params.files.map((file) => ({
        id: file.id,
        memoryId: params.memoryId,
        uploadedByUserId: params.uploadedByUserId,
        kind: file.kind,
        storageKey: file.storageKey,
        sizeBytes: BigInt(file.sizeBytes),
        status: 'pending',
      })),
    })
  }

  async markReady(
    mediaId: string,
    sizeBytes: number,
    viewerUserId: string,
  ): Promise<MarkMediaReadyResult | null> {
    const updated = await this.prisma.media.updateMany({
      where: { id: mediaId, status: 'pending' },
      data: { status: 'ready', sizeBytes: BigInt(sizeBytes) },
    })
    const item = await this.findById(mediaId, viewerUserId)
    return item === null ? null : { item, transitioned: updated.count === 1 }
  }

  async deleteById(mediaId: string): Promise<string | null> {
    const existing = await this.prisma.media.findUnique({
      where: { id: mediaId },
      select: { storageKey: true },
    })
    if (existing === null) {
      return null
    }
    await this.prisma.media.delete({ where: { id: mediaId } })
    return existing.storageKey
  }

  async deleteManyByIds(mediaIds: readonly string[]): Promise<void> {
    if (mediaIds.length === 0) {
      return
    }
    await this.prisma.media.deleteMany({ where: { id: { in: [...mediaIds] } } })
  }

  async listAccountMemberIds(accountId: string): Promise<readonly string[]> {
    const members = await this.prisma.accountMember.findMany({
      where: { accountId },
      select: { userId: true },
    })
    return members.map((member) => member.userId)
  }
}
