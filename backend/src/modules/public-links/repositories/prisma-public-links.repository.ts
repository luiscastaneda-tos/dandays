import type { PrismaClient } from '../../../generated/prisma/client'
import { sanitizeMemoryEmotions } from '../../../shared/memories/emotions'
import type { PublicLinksRepository } from '../public-links.repository'
import type {
  PublicLinkAccessMode,
  StoredPublicLink,
  StoredPublicMemoryPage,
} from '../public-links.types'

function formatDateOnly(date: Date | null): string | null {
  return date === null ? null : date.toISOString().slice(0, 10)
}

function toStoredLink(row: {
  id: string
  token: string
  accessMode: PublicLinkAccessMode
  createdAt: Date
}): StoredPublicLink {
  return {
    id: row.id,
    token: row.token,
    accessMode: row.accessMode,
    createdAt: row.createdAt.toISOString(),
  }
}

export class PrismaPublicLinksRepository implements PublicLinksRepository {
  constructor(private readonly prisma: PrismaClient) {}

  async findActiveByMemoryId(memoryId: string): Promise<StoredPublicLink | null> {
    const row = await this.prisma.memoryPublicLink.findFirst({
      where: { memoryId, revokedAt: null },
      select: { id: true, token: true, accessMode: true, createdAt: true },
    })
    return row === null ? null : toStoredLink(row)
  }

  async upsertActive(params: {
    readonly memoryId: string
    readonly createdByUserId: string
    readonly accessMode: PublicLinkAccessMode
    readonly token: string
  }): Promise<StoredPublicLink> {
    return await this.prisma.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`memory-public-link:${params.memoryId}`}))`
      const existing = await tx.memoryPublicLink.findFirst({
        where: { memoryId: params.memoryId, revokedAt: null },
        select: { id: true, token: true, accessMode: true, createdAt: true },
      })
      if (existing !== null) {
        if (existing.accessMode === params.accessMode) {
          return toStoredLink(existing)
        }
        const updated = await tx.memoryPublicLink.update({
          where: { id: existing.id },
          data: { accessMode: params.accessMode },
          select: { id: true, token: true, accessMode: true, createdAt: true },
        })
        return toStoredLink(updated)
      }
      const created = await tx.memoryPublicLink.create({
        data: {
          memoryId: params.memoryId,
          createdByUserId: params.createdByUserId,
          accessMode: params.accessMode,
          token: params.token,
        },
        select: { id: true, token: true, accessMode: true, createdAt: true },
      })
      return toStoredLink(created)
    })
  }

  async rotateActive(params: {
    readonly memoryId: string
    readonly createdByUserId: string
    readonly token: string
  }): Promise<StoredPublicLink> {
    return await this.prisma.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`memory-public-link:${params.memoryId}`}))`
      const existing = await tx.memoryPublicLink.findFirst({
        where: { memoryId: params.memoryId, revokedAt: null },
        select: { id: true, accessMode: true },
      })
      const nextMode: PublicLinkAccessMode = existing?.accessMode ?? 'view_only'
      if (existing !== null) {
        await tx.memoryPublicLink.update({
          where: { id: existing.id },
          data: { revokedAt: new Date() },
        })
      }
      const created = await tx.memoryPublicLink.create({
        data: {
          memoryId: params.memoryId,
          createdByUserId: params.createdByUserId,
          accessMode: nextMode,
          token: params.token,
        },
        select: { id: true, token: true, accessMode: true, createdAt: true },
      })
      return toStoredLink(created)
    })
  }

  async revokeActive(memoryId: string): Promise<void> {
    await this.prisma.memoryPublicLink.updateMany({
      where: { memoryId, revokedAt: null },
      data: { revokedAt: new Date() },
    })
  }

  async findPublicMemoryByToken(params: {
    readonly token: string
    readonly limit: number
    readonly cursor?: string | undefined
  }): Promise<StoredPublicMemoryPage | null> {
    const link = await this.prisma.memoryPublicLink.findFirst({
      where: { token: params.token, revokedAt: null },
      select: {
        memory: {
          select: {
            id: true,
            title: true,
            happenedAt: true,
            place: true,
            emotions: true,
            description: true,
            coverMediaId: true,
            account: {
              select: {
                members: {
                  where: { role: 'owner' },
                  select: { user: { select: { displayName: true } } },
                  take: 1,
                },
              },
            },
            media: {
              where: { status: 'ready' },
              orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
              select: { id: true, kind: true, storageKey: true },
            },
          },
        },
      },
    })

    if (link === null) {
      return null
    }

    const { memory } = link
    const orderedMedia =
      memory.coverMediaId === null
        ? memory.media
        : [
            ...memory.media.filter((item) => item.id === memory.coverMediaId),
            ...memory.media.filter((item) => item.id !== memory.coverMediaId),
          ]

    let startIndex = 0
    if (params.cursor !== undefined) {
      const cursorIndex = orderedMedia.findIndex((item) => item.id === params.cursor)
      startIndex = cursorIndex === -1 ? orderedMedia.length : cursorIndex + 1
    }

    const pageItems = orderedMedia.slice(startIndex, startIndex + params.limit)
    const hasMore = startIndex + params.limit < orderedMedia.length
    const nextCursor = hasMore ? (pageItems[pageItems.length - 1]?.id ?? null) : null
    const ownerName = memory.account.members[0]?.user.displayName ?? 'Dandays'

    return {
      memory: {
        title: memory.title,
        happenedAt: formatDateOnly(memory.happenedAt),
        place: memory.place,
        emotions: sanitizeMemoryEmotions(memory.emotions),
        description: memory.description,
        sharedByDisplayName: ownerName,
      },
      media: {
        items: pageItems,
        total: orderedMedia.length,
        nextCursor,
      },
    }
  }
}
