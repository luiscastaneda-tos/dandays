import type { Prisma, PrismaClient } from '../../../generated/prisma/client'
import type { NotificationEvent } from '../../../shared/notifications/notifications-publisher'
import type { ReactionKindValue } from '../../../shared/reactions/reaction-kinds'
import {
  addMediaToPayload,
  buildNotificationPayload,
  familyInvitationReceivedPayloadSchema,
  familySubscriptionEventPayloadSchema,
  folderSharedPayloadSchema,
  invitationAcceptedPayloadSchema,
  invitationReceivedPayloadSchema,
  memoryCommentedPayloadSchema,
  memoryLikedPayloadSchema,
  memoryMediaAddedPayloadSchema,
  memorySharedPayloadSchema,
  mergeLikeToPayload,
  subscriptionPaymentFailedPayloadSchema,
  type MemoryLikedPayload,
} from '../notification-payload'
import type { NotificationsRepository } from '../notifications.repository'
import type {
  FamilyInvitationStatusValue,
  ListNotificationsQuery,
  MemoryLikedEvent,
  MemoryMediaAddedEvent,
  NotificationMediaKind,
  StoredListNotificationsResult,
  StoredNotificationActor,
  StoredNotificationItem,
  StoredNotificationTarget,
  SubscriptionStatusValue,
} from '../notifications.service'

const EMAIL_INVITATION_VISIBLE_WINDOW_MS = 30 * 24 * 60 * 60 * 1000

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
  | {
      readonly id: string
      readonly type: 'memory_commented'
      readonly createdAt: string
      readonly readAt: string | null
      readonly actorUserId: string
      readonly memoryId: string
      readonly commentId: string
      readonly mediaId: string | null
    }
  | {
      readonly id: string
      readonly type: 'memory_liked'
      readonly createdAt: string
      readonly readAt: string | null
      readonly actorUserId: string
      readonly memoryId: string
      readonly mediaId: string | null
      readonly reactionKind: ReactionKindValue
      readonly actorsCount: number
    }
  | {
      readonly id: string
      readonly type: 'family_invitation_received'
      readonly createdAt: string
      readonly readAt: string | null
      readonly actorUserId: string
      readonly invitationId: string
    }
  | {
      readonly id: string
      readonly type: 'family_invitation_accepted' | 'family_member_removed' | 'family_member_left'
      readonly createdAt: string
      readonly readAt: string | null
      readonly actorUserId: string
      readonly subscriptionId: string
    }
  | {
      readonly id: string
      readonly type:
        | 'subscription_payment_failed'
        | 'subscription_started'
        | 'subscription_cancel_scheduled'
        | 'subscription_ended'
      readonly createdAt: string
      readonly readAt: string | null
      readonly actorUserId: null
      readonly subscriptionId: string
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
    | 'memory_commented'
    | 'memory_liked'
    | 'family_invitation_received'
    | 'family_invitation_accepted'
    | 'family_member_removed'
    | 'family_member_left'
    | 'subscription_payment_failed'
    | 'subscription_started'
    | 'subscription_cancel_scheduled'
    | 'subscription_ended'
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
    case 'memory_commented': {
      const parsed = memoryCommentedPayloadSchema.safeParse(row.payload)
      if (!parsed.success) {
        return null
      }
      return {
        id: row.id,
        type: 'memory_commented',
        createdAt,
        readAt,
        actorUserId: parsed.data.actorUserId,
        memoryId: parsed.data.memoryId,
        commentId: parsed.data.commentId,
        mediaId: parsed.data.mediaId,
      }
    }
    case 'memory_liked': {
      const parsed = memoryLikedPayloadSchema.safeParse(row.payload)
      if (!parsed.success) {
        return null
      }
      return {
        id: row.id,
        type: 'memory_liked',
        createdAt,
        readAt,
        actorUserId: parsed.data.actorUserId,
        memoryId: parsed.data.memoryId,
        mediaId: parsed.data.mediaId,
        reactionKind: parsed.data.reactionKind,
        actorsCount: parsed.data.actorsCount,
      }
    }
    case 'family_invitation_received': {
      const parsed = familyInvitationReceivedPayloadSchema.safeParse(row.payload)
      if (!parsed.success) {
        return null
      }
      return {
        id: row.id,
        type: 'family_invitation_received',
        createdAt,
        readAt,
        actorUserId: parsed.data.actorUserId,
        invitationId: parsed.data.invitationId,
      }
    }
    case 'family_invitation_accepted':
    case 'family_member_removed':
    case 'family_member_left': {
      const parsed = familySubscriptionEventPayloadSchema.safeParse(row.payload)
      if (!parsed.success) {
        return null
      }
      return {
        id: row.id,
        type: row.type,
        createdAt,
        readAt,
        actorUserId: parsed.data.actorUserId,
        subscriptionId: parsed.data.subscriptionId,
      }
    }
    case 'subscription_payment_failed':
    case 'subscription_started':
    case 'subscription_cancel_scheduled':
    case 'subscription_ended': {
      const parsed = subscriptionPaymentFailedPayloadSchema.safeParse(row.payload)
      if (!parsed.success) {
        return null
      }
      return {
        id: row.id,
        type: row.type,
        createdAt,
        readAt,
        actorUserId: null,
        subscriptionId: parsed.data.subscriptionId,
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
    const emailInvitationSince = new Date(Date.now() - EMAIL_INVITATION_VISIBLE_WINDOW_MS)
    const [recipient, unreadCount, pendingIncoming, pendingOutgoingCount, visibleEmailCount] =
      await Promise.all([
        this.prisma.user.findUnique({ where: { id: userId }, select: { displayName: true } }),
        this.prisma.notification.count({ where: { userId, readAt: null } }),
        this.prisma.personLinkRequest.findMany({
          where: { toUserId: userId, status: 'pending' },
          select: { id: true },
        }),
        this.prisma.personLinkRequest.count({
          where: { fromUserId: userId, status: 'pending' },
        }),
        this.prisma.emailInvitation.count({
          where: {
            fromUserId: userId,
            dismissedAt: null,
            createdAt: { gte: emailInvitationSince },
            OR: [{ personId: null }, { person: { linkedUserId: null } }],
          },
        }),
      ])
    const counts = {
      unread: unreadCount,
      pendingRequests: pendingIncoming.length,
      sent: pendingOutgoingCount + visibleEmailCount,
    }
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
    const items = await this.hydrateRows(parsedRows, userId)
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

  async createMemoryLikeIfNotRecent(event: MemoryLikedEvent, since: Date): Promise<void> {
    const lockKey = `memory_liked:${event.userId}:${event.memoryId}:${event.mediaId ?? 'memory'}`
    await this.prisma.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${lockKey}))`
      const recent = await tx.notification.findMany({
        where: {
          userId: event.userId,
          type: 'memory_liked',
          createdAt: { gte: since },
          payload: { path: ['memoryId'], equals: event.memoryId },
        },
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
        select: { id: true, payload: true, readAt: true },
      })
      let openUnread: { id: string; payload: MemoryLikedPayload } | null = null
      let hasReadMatch = false
      for (const row of recent) {
        const parsed = memoryLikedPayloadSchema.safeParse(row.payload)
        if (!parsed.success || parsed.data.mediaId !== event.mediaId) {
          continue
        }
        if (row.readAt === null) {
          openUnread = { id: row.id, payload: parsed.data }
          break
        }
        if (
          parsed.data.actorUserId === event.actorUserId ||
          parsed.data.actorUserIds.includes(event.actorUserId)
        ) {
          hasReadMatch = true
        }
      }
      if (openUnread !== null) {
        await tx.notification.update({
          where: { id: openUnread.id },
          data: {
            payload: mergeLikeToPayload(openUnread.payload, event.actorUserId, event.reactionKind),
            createdAt: new Date(),
          },
        })
        return
      }
      if (hasReadMatch) {
        return
      }
      await tx.notification.create({
        data: {
          userId: event.userId,
          type: event.type,
          payload: buildNotificationPayload(event),
        },
      })
    })
  }

  private async hydrateRows(
    rows: readonly ParsedNotificationRow[],
    recipientUserId: string,
  ): Promise<readonly StoredNotificationItem[]> {
    if (rows.length === 0) {
      return []
    }
    const actorIds = [
      ...new Set(rows.flatMap((row) => (row.actorUserId === null ? [] : [row.actorUserId]))),
    ]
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
          row.type === 'memory_media_added' ||
          row.type === 'memory_commented' ||
          row.type === 'memory_liked'
            ? [row.memoryId]
            : [],
        ),
      ),
    ]
    const commentIds = [
      ...new Set(rows.flatMap((row) => (row.type === 'memory_commented' ? [row.commentId] : []))),
    ]
    const mediaIds = [
      ...new Set(
        rows.flatMap((row) =>
          (row.type === 'memory_commented' || row.type === 'memory_liked') && row.mediaId !== null
            ? [row.mediaId]
            : [],
        ),
      ),
    ]
    const familyInvitationIds = [
      ...new Set(
        rows.flatMap((row) =>
          row.type === 'family_invitation_received' ? [row.invitationId] : [],
        ),
      ),
    ]
    const subscriptionIds = [
      ...new Set(
        rows.flatMap((row) =>
          row.type === 'family_invitation_accepted' ||
          row.type === 'family_member_left' ||
          row.type === 'subscription_payment_failed' ||
          row.type === 'subscription_started' ||
          row.type === 'subscription_cancel_scheduled' ||
          row.type === 'subscription_ended'
            ? [row.subscriptionId]
            : [],
        ),
      ),
    ]
    const [
      actors,
      linkRequests,
      persons,
      folders,
      memories,
      comments,
      mediaItems,
      familyInvitations,
      subscriptions,
    ] = await Promise.all([
      actorIds.length === 0
        ? Promise.resolve([])
        : this.prisma.user.findMany({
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
              person: { select: { fullName: true, nickname: true, relationship: true } },
            },
          }),
      personIds.length === 0
        ? Promise.resolve([])
        : this.prisma.person.findMany({
            where: { id: { in: personIds } },
            select: {
              id: true,
              fullName: true,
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
      commentIds.length === 0
        ? Promise.resolve([])
        : this.prisma.comment.findMany({
            where: { id: { in: commentIds } },
            select: { id: true },
          }),
      mediaIds.length === 0
        ? Promise.resolve([])
        : this.prisma.media.findMany({
            where: { id: { in: mediaIds }, status: 'ready' },
            select: { id: true, kind: true },
          }),
      familyInvitationIds.length === 0
        ? Promise.resolve([])
        : this.prisma.familyInvitation.findMany({
            where: { id: { in: familyInvitationIds } },
            select: {
              id: true,
              status: true,
              subscription: { select: { plan: { select: { name: true } } } },
            },
          }),
      subscriptionIds.length === 0
        ? Promise.resolve([])
        : this.prisma.subscription.findMany({
            where: { id: { in: subscriptionIds } },
            select: {
              id: true,
              status: true,
              plan: { select: { name: true } },
              ownerAccount: {
                select: {
                  members: {
                    where: { userId: recipientUserId, role: 'owner' },
                    select: { userId: true },
                    take: 1,
                  },
                },
              },
            },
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
    const existingCommentIds = new Set(comments.map((comment) => comment.id))
    const mediaKindById = new Map<string, NotificationMediaKind>(
      mediaItems.map((item) => [item.id, item.kind]),
    )
    const familyInvitationsById = new Map<
      string,
      { status: FamilyInvitationStatusValue; planName: string }
    >(
      familyInvitations.map((inv) => [
        inv.id,
        { status: inv.status, planName: inv.subscription.plan.name },
      ]),
    )
    const subscriptionsById = new Map<
      string,
      { status: SubscriptionStatusValue; planName: string; isOwner: boolean }
    >(
      subscriptions.map((sub) => [
        sub.id,
        {
          status: sub.status,
          planName: sub.plan.name,
          isOwner: sub.ownerAccount.members.length > 0,
        },
      ]),
    )
    return rows.map((row): StoredNotificationItem => {
      const target = this.buildTarget(
        row,
        requestsById,
        personsById,
        foldersById,
        memoriesById,
        existingCommentIds,
        mediaKindById,
        familyInvitationsById,
        subscriptionsById,
      )
      return {
        id: row.id,
        type: row.type,
        createdAt: row.createdAt,
        readAt: row.readAt,
        actor: row.actorUserId === null ? null : (actorsById.get(row.actorUserId) ?? null),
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
        person: { fullName: string | null; nickname: string | null; relationship: string | null }
      }
    >,
    personsById: ReadonlyMap<
      string,
      {
        id: string
        fullName: string | null
        nickname: string | null
        linkedUser: { displayName: string } | null
      }
    >,
    foldersById: ReadonlyMap<string, string>,
    memoriesById: ReadonlyMap<string, string>,
    existingCommentIds: ReadonlySet<string>,
    mediaKindById: ReadonlyMap<string, NotificationMediaKind>,
    familyInvitationsById: ReadonlyMap<
      string,
      { status: FamilyInvitationStatusValue; planName: string }
    >,
    subscriptionsById: ReadonlyMap<
      string,
      { status: SubscriptionStatusValue; planName: string; isOwner: boolean }
    >,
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
          personNickname: request.person.nickname ?? request.person.fullName,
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
              : (person.nickname ?? person.fullName ?? person.linkedUser?.displayName ?? null),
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
      case 'memory_commented': {
        const mediaKind = row.mediaId === null ? null : (mediaKindById.get(row.mediaId) ?? null)
        const mediaReady = row.mediaId === null || mediaKind !== null
        return {
          kind: 'memory_activity',
          memoryId: row.memoryId,
          memoryTitle: memoriesById.get(row.memoryId) ?? null,
          mediaId: row.mediaId,
          mediaKind,
          available: existingCommentIds.has(row.commentId) && mediaReady,
        }
      }
      case 'memory_liked': {
        const mediaKind = row.mediaId === null ? null : (mediaKindById.get(row.mediaId) ?? null)
        const mediaReady = row.mediaId === null || mediaKind !== null
        return {
          kind: 'memory_activity',
          memoryId: row.memoryId,
          memoryTitle: memoriesById.get(row.memoryId) ?? null,
          mediaId: row.mediaId,
          mediaKind,
          available: mediaReady,
          reactionKind: row.reactionKind,
          actorsCount: row.actorsCount,
        }
      }
      case 'family_invitation_received': {
        const inv = familyInvitationsById.get(row.invitationId)
        return {
          kind: 'family_invitation',
          invitationId: row.invitationId,
          status: inv?.status ?? 'canceled',
          planName: inv?.planName ?? 'Familiar',
        }
      }
      case 'family_invitation_accepted':
      case 'family_member_left': {
        const sub = subscriptionsById.get(row.subscriptionId)
        return {
          kind: 'membership',
          available: sub?.isOwner === true,
        }
      }
      case 'family_member_removed':
        return {
          kind: 'membership',
          available: true,
        }
      case 'subscription_payment_failed':
      case 'subscription_started':
      case 'subscription_cancel_scheduled':
      case 'subscription_ended': {
        const sub = subscriptionsById.get(row.subscriptionId)
        return {
          kind: 'billing',
          status: sub?.status ?? (row.type === 'subscription_ended' ? 'canceled' : 'active'),
          planName: sub?.planName ?? 'Familiar',
          available: sub?.isOwner === true,
        }
      }
    }
  }
}
