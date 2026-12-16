import type { Prisma, PrismaClient } from '../../../generated/prisma/client'
import type { NotificationEvent } from '../../../shared/notifications/notifications-publisher'
import {
  addMediaToPayload,
  buildNotificationPayload,
  folderSharedPayloadSchema,
  invitationAcceptedPayloadSchema,
  invitationReceivedPayloadSchema,
  memoryMediaAddedPayloadSchema,
  memorySharedPayloadSchema,
} from '../notification-payload'
import type { NotificationsRepository } from '../notifications.repository'
import type {
  ListNotificationsQuery,
  MemoryMediaAddedEvent,
  StoredListNotificationsResult,
  StoredNotificationActor,
  StoredNotificationItem,
  StoredNotificationTarget,
} from '../notifications.service'

type ParsedNotificationRow =
  | {
      readonly id: string
      readonly type: 'invitation_received'
      readonly createdAt: string
      readonly readAt: string | null
      readonly actorUserId: string
      readonly linkRequestId: string
    }
  | {
      readonly id: string
      readonly type: 'invitation_accepted'
      readonly createdAt: string
      readonly readAt: string | null
      readonly actorUserId: string
      readonly personId: string
    }
  | {
      readonly id: string
      readonly type: 'folder_shared'
      readonly createdAt: string
      readonly readAt: string | null
      readonly actorUserId: string
      readonly folderId: string
    }
  | {
      readonly id: string
      readonly type: 'memory_shared' | 'memory_collaboration_invited'
      readonly createdAt: string
      readonly readAt: string | null
      readonly actorUserId: string
      readonly memoryId: string
    }
  | {
      readonly id: string
      readonly type: 'memory_media_added'
      readonly createdAt: string
      readonly readAt: string | null
      readonly actorUserId: string
      readonly memoryId: string
      readonly photos: number
      readonly videos: number
      readonly audios: number
    }

function parseRow(row: {
  id: string
  type:
    | 'invitation_received'
    | 'invitation_accepted'
    | 'folder_shared'
    | 'memory_shared'
    | 'memory_collaboration_invited'
    | 'memory_media_added'
  payload: Prisma.JsonValue
  createdAt: Date
  readAt: Date | null
}): ParsedNotificationRow | null {
  const createdAt = row.createdAt.toISOString()
  const readAt = row.readAt === null ? null : row.readAt.toISOString()
  switch (row.type) {
    case 'invitation_received': {
      const parsed = invitationReceivedPayloadSchema.safeParse(row.payload)
      if (!parsed.success) {
        return null
      }
      return {
        id: row.id,
        type: 'invitation_received',
        createdAt,
        readAt,
        actorUserId: parsed.data.actorUserId,
        linkRequestId: parsed.data.linkRequestId,
      }
    }
    case 'invitation_accepted': {
      const parsed = invitationAcceptedPayloadSchema.safeParse(row.payload)
      if (!parsed.success) {
        return null
      }
      return {
        id: row.id,
        type: 'invitation_accepted',
        createdAt,
        readAt,
        actorUserId: parsed.data.actorUserId,
        personId: parsed.data.personId,
      }
    }
    case 'folder_shared': {
      const parsed = folderSharedPayloadSchema.safeParse(row.payload)
      if (!parsed.success) {
        return null
      }
      return {
        id: row.id,
        type: 'folder_shared',
        createdAt,
        readAt,
        actorUserId: parsed.data.actorUserId,
        folderId: parsed.data.folderId,
      }
    }
    case 'memory_media_added': {
      const parsed = memoryMediaAddedPayloadSchema.safeParse(row.payload)
      if (!parsed.success) {
        return null
      }
      return {
        id: row.id,
        type: 'memory_media_added',
        createdAt,
        readAt,
        actorUserId: parsed.data.actorUserId,
        memoryId: parsed.data.memoryId,
        photos: parsed.data.photos,
        videos: parsed.data.videos,
        audios: parsed.data.audios,
      }
    }
    case 'memory_shared':
    case 'memory_collaboration_invited': {
      const parsed = memorySharedPayloadSchema.safeParse(row.payload)
      if (!parsed.success) {
        return null
      }
      return {
        id: row.id,
        type: row.type,
        createdAt,
        readAt,
        actorUserId: parsed.data.actorUserId,
        memoryId: parsed.data.memoryId,
      }
    }
  }
}

export class PrismaNotificationsRepository implements NotificationsRepository {
  constructor(private readonly prisma: PrismaClient) {}

  async listByUser(
    userId: string,
    query: ListNotificationsQuery,
  ): Promise<StoredListNotificationsResult> {
    const [recipient, unreadCount, pendingIncoming] = await Promise.all([
      this.prisma.user.findUnique({ where: { id: userId }, select: { displayName: true } }),
      this.prisma.notification.count({ where: { userId, readAt: null } }),
      this.prisma.personLinkRequest.findMany({
        where: { toUserId: userId, status: 'pending' },
        select: { id: true },
      }),
    ])
    const counts = { unread: unreadCount, pendingRequests: pendingIncoming.length }
    const recipientDisplayName = recipient?.displayName ?? null
    if (query.filter === 'requests' && pendingIncoming.length === 0) {
      return { recipientDisplayName, items: [], nextCursor: null, counts }
    }
    const where: Prisma.NotificationWhereInput = { userId }
    if (query.filter === 'unread') {
      where.readAt = null
    } else if (query.filter === 'requests') {
      where.type = 'invitation_received'
      where.OR = pendingIncoming.map((request) => ({
        payload: { path: ['linkRequestId'], equals: request.id },
      }))
    }
    const rows = await this.prisma.notification.findMany({
      where,
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      ...(query.cursor === undefined ? {} : { cursor: { id: query.cursor }, skip: 1 }),
      take: query.limit + 1,
      select: {
        id: true,
        type: true,
        payload: true,
        createdAt: true,
        readAt: true,
      },
    })
    const hasMore = rows.length > query.limit
    const pageRows = hasMore ? rows.slice(0, query.limit) : rows
    const nextCursor = hasMore ? (pageRows.at(-1)?.id ?? null) : null
    const parsedRows = pageRows
      .map(parseRow)
      .filter((item): item is ParsedNotificationRow => item !== null)
    const items = await this.hydrateRows(parsedRows)
    return { recipientDisplayName, items, nextCursor, counts }
  }

  async countUnread(userId: string): Promise<number> {
    return await this.prisma.notification.count({ where: { userId, readAt: null } })
  }

  async markRead(userId: string, notificationId: string): Promise<boolean> {
    const existing = await this.prisma.notification.findFirst({
      where: { id: notificationId, userId },
      select: { id: true, readAt: true },
    })
    if (existing === null) {
      return false
    }
    if (existing.readAt === null) {
      await this.prisma.notification.update({
        where: { id: existing.id },
        data: { readAt: new Date() },
      })
    }
    return true
  }

  async markAllRead(userId: string): Promise<void> {
    await this.prisma.notification.updateMany({
      where: { userId, readAt: null },
      data: { readAt: new Date() },
    })
  }

  async create(event: NotificationEvent): Promise<void> {
    await this.prisma.notification.create({
      data: {
        userId: event.userId,
        type: event.type,
        payload: buildNotificationPayload(event),
      },
    })
  }

  async addToMediaGroup(event: MemoryMediaAddedEvent, openSince: Date): Promise<void> {
    const lockKey = `memory_media_added:${event.userId}:${event.memoryId}:${event.actorUserId}`
    await this.prisma.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${lockKey}))`
      const open = await tx.notification.findFirst({
        where: {
          userId: event.userId,
          type: 'memory_media_added',
          readAt: null,
          createdAt: { gte: openSince },
          AND: [
            { payload: { path: ['memoryId'], equals: event.memoryId } },
            { payload: { path: ['actorUserId'], equals: event.actorUserId } },
          ],
        },
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
        select: { id: true, payload: true },
      })
      const current = open === null ? null : memoryMediaAddedPayloadSchema.safeParse(open.payload)
      if (open === null || current?.success !== true) {
        await tx.notification.create({
          data: {
            userId: event.userId,
            type: event.type,
            payload: buildNotificationPayload(event),
          },
        })
        return
      }
      await tx.notification.update({
        where: { id: open.id },
        data: {
          payload: addMediaToPayload(current.data, event.mediaKind),
          createdAt: new Date(),
        },
      })
    })
  }

  private async hydrateRows(
    rows: readonly ParsedNotificationRow[],
  ): Promise<readonly StoredNotificationItem[]> {
    if (rows.length === 0) {
      return []
    }
    const actorIds = [...new Set(rows.map((row) => row.actorUserId))]
    const linkRequestIds = [
      ...new Set(
        rows.flatMap((row) => (row.type === 'invitation_received' ? [row.linkRequestId] : [])),
      ),
    ]
    const personIds = [
      ...new Set(rows.flatMap((row) => (row.type === 'invitation_accepted' ? [row.personId] : []))),
    ]
    const folderIds = [
      ...new Set(rows.flatMap((row) => (row.type === 'folder_shared' ? [row.folderId] : []))),
    ]
    const memoryIds = [
      ...new Set(
        rows.flatMap((row) =>
          row.type === 'memory_shared' ||
          row.type === 'memory_collaboration_invited' ||
          row.type === 'memory_media_added'
            ? [row.memoryId]
            : [],
        ),
      ),
    ]
    const [actors, linkRequests, persons, folders, memories] = await Promise.all([
      this.prisma.user.findMany({
        where: { id: { in: actorIds } },
        select: { id: true, displayName: true, username: true, avatarPath: true },
      }),
      linkRequestIds.length === 0
        ? Promise.resolve([])
        : this.prisma.personLinkRequest.findMany({
            where: { id: { in: linkRequestIds } },
            select: {
              id: true,
              status: true,
              person: { select: { nickname: true, relationship: true } },
            },
          }),
      personIds.length === 0
        ? Promise.resolve([])
        : this.prisma.person.findMany({
            where: { id: { in: personIds } },
            select: {
              id: true,
              nickname: true,
              linkedUser: { select: { displayName: true } },
            },
          }),
      folderIds.length === 0
        ? Promise.resolve([])
        : this.prisma.folder.findMany({
            where: { id: { in: folderIds } },
            select: { id: true, name: true },
          }),
      memoryIds.length === 0
        ? Promise.resolve([])
        : this.prisma.memory.findMany({
            where: { id: { in: memoryIds } },
            select: { id: true, title: true },
          }),
    ])
    const actorsById = new Map<string, StoredNotificationActor>(
      actors.map((actor) => [
        actor.id,
        {
          userId: actor.id,
          displayName: actor.displayName,
          username: actor.username,
          avatarPath: actor.avatarPath,
        },
      ]),
    )
    const requestsById = new Map(linkRequests.map((request) => [request.id, request]))
    const personsById = new Map(persons.map((person) => [person.id, person]))
    const foldersById = new Map(folders.map((folder) => [folder.id, folder.name]))
    const memoriesById = new Map(memories.map((memory) => [memory.id, memory.title]))
    return rows.map((row): StoredNotificationItem => {
      const target = this.buildTarget(row, requestsById, personsById, foldersById, memoriesById)
      return {
        id: row.id,
        type: row.type,
        createdAt: row.createdAt,
        readAt: row.readAt,
        actor: actorsById.get(row.actorUserId) ?? null,
        target,
      }
    })
  }

  private buildTarget(
    row: ParsedNotificationRow,
    requestsById: ReadonlyMap<
      string,
      {
        id: string
        status: 'pending' | 'accepted' | 'declined' | 'canceled'
        person: { nickname: string | null; relationship: string | null }
      }
    >,
    personsById: ReadonlyMap<
      string,
      { id: string; nickname: string | null; linkedUser: { displayName: string } | null }
    >,
    foldersById: ReadonlyMap<string, string>,
    memoriesById: ReadonlyMap<string, string>,
  ): StoredNotificationTarget {
    switch (row.type) {
      case 'invitation_received': {
        const request = requestsById.get(row.linkRequestId)
        if (request === undefined) {
          return {
            kind: 'link_request',
            linkRequestId: row.linkRequestId,
            status: 'canceled',
            personRelationship: null,
            personNickname: null,
          }
        }
        return {
          kind: 'link_request',
          linkRequestId: row.linkRequestId,
          status: request.status,
          personRelationship: request.person.relationship,
          personNickname: request.person.nickname,
        }
      }
      case 'invitation_accepted': {
        const person = personsById.get(row.personId)
        return {
          kind: 'person',
          personId: row.personId,
          personDisplayName:
            person === undefined
              ? null
              : (person.nickname ?? person.linkedUser?.displayName ?? null),
        }
      }
      case 'folder_shared':
        return {
          kind: 'folder',
          folderId: row.folderId,
          folderName: foldersById.get(row.folderId) ?? null,
        }
      case 'memory_media_added':
        return {
          kind: 'memory_media',
          memoryId: row.memoryId,
          memoryTitle: memoriesById.get(row.memoryId) ?? null,
          photos: row.photos,
          videos: row.videos,
          audios: row.audios,
        }
      case 'memory_shared':
      case 'memory_collaboration_invited':
        return {
          kind: 'memory',
          memoryId: row.memoryId,
          memoryTitle: memoriesById.get(row.memoryId) ?? null,
        }
    }
  }
}
