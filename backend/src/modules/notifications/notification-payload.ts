import { z } from 'zod'
import type { NotificationEvent } from '../../shared/notifications/notifications-publisher'
import { REACTION_KINDS, type ReactionKindValue } from '../../shared/reactions/reaction-kinds'

export const invitationReceivedPayloadSchema = z.object({
  actorUserId: z.uuid(),
  linkRequestId: z.uuid(),
})

export const invitationAcceptedPayloadSchema = z.object({
  actorUserId: z.uuid(),
  linkRequestId: z.uuid(),
  personId: z.uuid(),
})

export const folderSharedPayloadSchema = z.object({
  actorUserId: z.uuid(),
  folderId: z.uuid(),
})

export const memorySharedPayloadSchema = z.object({
  actorUserId: z.uuid(),
  memoryId: z.uuid(),
})

const mediaCountSchema = z.number().int().nonnegative()

export const memoryMediaAddedPayloadSchema = z.object({
  actorUserId: z.uuid(),
  memoryId: z.uuid(),
  photos: mediaCountSchema,
  videos: mediaCountSchema,
  audios: mediaCountSchema,
})

export const memoryCommentedPayloadSchema = z.object({
  actorUserId: z.uuid(),
  memoryId: z.uuid(),
  commentId: z.uuid(),
  mediaId: z.uuid().nullable().default(null),
})

export const memoryLikedPayloadSchema = z.object({
  actorUserId: z.uuid(),
  memoryId: z.uuid(),
  mediaId: z.uuid().nullable().default(null),
  reactionKind: z.enum(REACTION_KINDS).default('like'),
  actorUserIds: z.array(z.uuid()).default([]),
  actorsCount: z.number().int().min(1).default(1),
})

export const familyInvitationReceivedPayloadSchema = z.object({
  actorUserId: z.uuid(),
  invitationId: z.uuid(),
})

export const familySubscriptionEventPayloadSchema = z.object({
  actorUserId: z.uuid(),
  subscriptionId: z.uuid(),
})

export const subscriptionPaymentFailedPayloadSchema = z.object({
  subscriptionId: z.uuid(),
})

export type InvitationReceivedPayload = z.output<typeof invitationReceivedPayloadSchema>
export type InvitationAcceptedPayload = z.output<typeof invitationAcceptedPayloadSchema>
export type FolderSharedPayload = z.output<typeof folderSharedPayloadSchema>
export type MemorySharedPayload = z.output<typeof memorySharedPayloadSchema>
export type MemoryMediaAddedPayload = z.output<typeof memoryMediaAddedPayloadSchema>
export type MemoryCommentedPayload = z.output<typeof memoryCommentedPayloadSchema>
export type MemoryLikedPayload = z.output<typeof memoryLikedPayloadSchema>
export type FamilyInvitationReceivedPayload = z.output<typeof familyInvitationReceivedPayloadSchema>
export type FamilySubscriptionEventPayload = z.output<typeof familySubscriptionEventPayloadSchema>
export type SubscriptionPaymentFailedPayload = z.output<
  typeof subscriptionPaymentFailedPayloadSchema
>

export function addMediaToPayload(
  payload: MemoryMediaAddedPayload,
  mediaKind: 'photo' | 'video' | 'audio',
): MemoryMediaAddedPayload {
  return memoryMediaAddedPayloadSchema.parse({
    ...payload,
    photos: payload.photos + (mediaKind === 'photo' ? 1 : 0),
    videos: payload.videos + (mediaKind === 'video' ? 1 : 0),
    audios: payload.audios + (mediaKind === 'audio' ? 1 : 0),
  })
}

export function mergeLikeToPayload(
  payload: MemoryLikedPayload,
  actorUserId: string,
  reactionKind?: ReactionKindValue,
): MemoryLikedPayload {
  const actorUserIds = [...new Set([...payload.actorUserIds, payload.actorUserId, actorUserId])]
  return memoryLikedPayloadSchema.parse({
    actorUserId,
    memoryId: payload.memoryId,
    mediaId: payload.mediaId,
    reactionKind: reactionKind ?? 'like',
    actorUserIds,
    actorsCount: actorUserIds.length,
  })
}

export function buildNotificationPayload(
  event: NotificationEvent,
):
  | InvitationReceivedPayload
  | InvitationAcceptedPayload
  | FolderSharedPayload
  | MemorySharedPayload
  | MemoryMediaAddedPayload
  | MemoryCommentedPayload
  | MemoryLikedPayload
  | FamilyInvitationReceivedPayload
  | FamilySubscriptionEventPayload
  | SubscriptionPaymentFailedPayload {
  switch (event.type) {
    case 'invitation_received':
      return invitationReceivedPayloadSchema.parse({
        actorUserId: event.actorUserId,
        linkRequestId: event.linkRequestId,
      })
    case 'invitation_accepted':
      return invitationAcceptedPayloadSchema.parse({
        actorUserId: event.actorUserId,
        linkRequestId: event.linkRequestId,
        personId: event.personId,
      })
    case 'folder_shared':
      return folderSharedPayloadSchema.parse({
        actorUserId: event.actorUserId,
        folderId: event.folderId,
      })
    case 'memory_shared':
    case 'memory_collaboration_invited':
      return memorySharedPayloadSchema.parse({
        actorUserId: event.actorUserId,
        memoryId: event.memoryId,
      })
    case 'memory_media_added':
      return addMediaToPayload(
        {
          actorUserId: event.actorUserId,
          memoryId: event.memoryId,
          photos: 0,
          videos: 0,
          audios: 0,
        },
        event.mediaKind,
      )
    case 'memory_commented':
      return memoryCommentedPayloadSchema.parse({
        actorUserId: event.actorUserId,
        memoryId: event.memoryId,
        commentId: event.commentId,
        mediaId: event.mediaId,
      })
    case 'memory_liked':
      return memoryLikedPayloadSchema.parse({
        actorUserId: event.actorUserId,
        memoryId: event.memoryId,
        mediaId: event.mediaId,
        reactionKind: event.reactionKind ?? 'like',
        actorUserIds: [event.actorUserId],
        actorsCount: 1,
      })
    case 'family_invitation_received':
      return familyInvitationReceivedPayloadSchema.parse({
        actorUserId: event.actorUserId,
        invitationId: event.invitationId,
      })
    case 'family_invitation_accepted':
    case 'family_member_removed':
    case 'family_member_left':
      return familySubscriptionEventPayloadSchema.parse({
        actorUserId: event.actorUserId,
        subscriptionId: event.subscriptionId,
      })
    case 'subscription_payment_failed':
    case 'subscription_started':
    case 'subscription_cancel_scheduled':
    case 'subscription_ended':
      return subscriptionPaymentFailedPayloadSchema.parse({
        subscriptionId: event.subscriptionId,
      })
  }
}
