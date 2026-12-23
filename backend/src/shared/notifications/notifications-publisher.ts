import type { ReactionKindValue } from '../reactions/reaction-kinds'

export type NotificationEvent =
  | {
      readonly type: 'invitation_received'
      readonly userId: string
      readonly actorUserId: string
      readonly linkRequestId: string
    }
  | {
      readonly type: 'invitation_accepted'
      readonly userId: string
      readonly actorUserId: string
      readonly linkRequestId: string
      readonly personId: string
    }
  | {
      readonly type: 'folder_shared'
      readonly userId: string
      readonly actorUserId: string
      readonly folderId: string
    }
  | {
      readonly type: 'memory_shared'
      readonly userId: string
      readonly actorUserId: string
      readonly memoryId: string
    }
  | {
      readonly type: 'memory_collaboration_invited'
      readonly userId: string
      readonly actorUserId: string
      readonly memoryId: string
    }
  | {
      readonly type: 'memory_media_added'
      readonly userId: string
      readonly actorUserId: string
      readonly memoryId: string
      readonly mediaKind: 'photo' | 'video' | 'audio'
    }
  | {
      readonly type: 'memory_commented'
      readonly userId: string
      readonly actorUserId: string
      readonly memoryId: string
      readonly commentId: string
      readonly mediaId: string | null
    }
  | {
      readonly type: 'memory_liked'
      readonly userId: string
      readonly actorUserId: string
      readonly memoryId: string
      readonly mediaId: string | null
      readonly reactionKind?: ReactionKindValue
    }
  | {
      readonly type: 'family_invitation_received'
      readonly userId: string
      readonly actorUserId: string
      readonly invitationId: string
    }
  | {
      readonly type: 'family_invitation_accepted'
      readonly userId: string
      readonly actorUserId: string
      readonly subscriptionId: string
    }
  | {
      readonly type: 'family_member_removed'
      readonly userId: string
      readonly actorUserId: string
      readonly subscriptionId: string
    }
  | {
      readonly type: 'family_member_left'
      readonly userId: string
      readonly actorUserId: string
      readonly subscriptionId: string
    }
  | {
      readonly type: 'subscription_payment_failed'
      readonly userId: string
      readonly subscriptionId: string
    }
  | {
      readonly type: 'subscription_started'
      readonly userId: string
      readonly subscriptionId: string
    }
  | {
      readonly type: 'subscription_cancel_scheduled'
      readonly userId: string
      readonly subscriptionId: string
    }
  | {
      readonly type: 'subscription_ended'
      readonly userId: string
      readonly subscriptionId: string
    }

export interface NotificationsPublisher {
  publish(event: NotificationEvent): Promise<void>
}

export const NOOP_NOTIFICATIONS_PUBLISHER: NotificationsPublisher = {
  publish: () => Promise.resolve(),
}
