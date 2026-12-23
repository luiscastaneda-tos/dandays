import { z } from 'zod'
import { REACTION_KINDS } from '../../shared/reactions/reaction-kinds'
import { NOTIFICATIONS_DEFAULT_LIMIT, NOTIFICATIONS_MAX_LIMIT } from './notifications.service'

export const notificationParamsSchema = z.object({
  id: z.uuid(),
})

export const listNotificationsQuerySchema = z.object({
  filter: z.enum(['all', 'unread', 'requests']).default('all'),
  limit: z.coerce
    .number()
    .int()
    .min(1)
    .max(NOTIFICATIONS_MAX_LIMIT)
    .default(NOTIFICATIONS_DEFAULT_LIMIT),
  cursor: z.uuid().optional(),
})

const notificationActorSchema = z.object({
  userId: z.uuid(),
  displayName: z.string().meta({ example: 'Ana Ruiz' }),
  username: z.string().meta({ example: 'ana.ruiz' }),
  avatarUrl: z.url().nullable(),
})

const notificationTargetSchema = z.discriminatedUnion('kind', [
  z.object({
    kind: z.literal('link_request'),
    linkRequestId: z.uuid(),
    status: z.enum(['pending', 'accepted', 'declined', 'canceled']),
    theirLabel: z.string().nullable().meta({ example: 'Hermana' }),
  }),
  z.object({
    kind: z.literal('person'),
    personId: z.uuid(),
    personDisplayName: z.string().nullable().meta({ example: 'Mamá' }),
  }),
  z.object({
    kind: z.literal('folder'),
    folderId: z.uuid(),
    folderName: z.string().meta({ example: 'Familia' }),
  }),
  z.object({
    kind: z.literal('memory'),
    memoryId: z.uuid(),
    memoryTitle: z.string().meta({ example: 'Comida del domingo' }),
  }),
  z.object({
    kind: z.literal('memory_media'),
    memoryId: z.uuid(),
    memoryTitle: z.string().meta({ example: 'Viaje a Oaxaca' }),
    photos: z.number().int().nonnegative(),
    videos: z.number().int().nonnegative(),
    audios: z.number().int().nonnegative(),
  }),
  z.object({
    kind: z.literal('memory_activity'),
    memoryId: z.uuid(),
    memoryTitle: z.string().meta({ example: 'Viaje a Oaxaca' }),
    mediaId: z.uuid().nullable(),
    mediaKind: z.enum(['photo', 'video', 'audio']).nullable(),
    reactionKind: z.enum(REACTION_KINDS).nullable().optional(),
    actorsCount: z.number().int().min(1).optional(),
  }),
  z.object({
    kind: z.literal('family_invitation'),
    invitationId: z.uuid(),
    status: z.enum(['pending', 'accepted', 'declined', 'canceled']),
    planName: z.string().meta({ example: 'Familiar' }),
  }),
  z.object({
    kind: z.literal('membership'),
  }),
  z.object({
    kind: z.literal('billing'),
    status: z.enum(['active', 'past_due', 'canceled']),
    planName: z.string().meta({ example: 'Familiar' }),
  }),
  z.object({
    kind: z.literal('unavailable'),
  }),
])

export const notificationItemSchema = z.object({
  id: z.uuid(),
  type: z.enum([
    'invitation_received',
    'invitation_accepted',
    'folder_shared',
    'memory_shared',
    'memory_collaboration_invited',
    'memory_media_added',
    'memory_commented',
    'memory_liked',
    'family_invitation_received',
    'family_invitation_accepted',
    'family_member_removed',
    'family_member_left',
    'subscription_payment_failed',
    'subscription_started',
    'subscription_cancel_scheduled',
    'subscription_ended',
  ]),
  createdAt: z.iso.datetime(),
  readAt: z.iso.datetime().nullable(),
  actor: notificationActorSchema.nullable(),
  target: notificationTargetSchema,
})

export const notificationsListSchema = z
  .object({
    items: z.array(notificationItemSchema),
    nextCursor: z.uuid().nullable(),
    counts: z.object({
      unread: z.number().int().nonnegative(),
      pendingRequests: z.number().int().nonnegative(),
      sent: z.number().int().nonnegative(),
    }),
  })
  .meta({ description: 'Paginated notifications inbox for the signed-in user.' })

export const unreadCountSchema = z
  .object({
    count: z.number().int().nonnegative(),
  })
  .meta({ description: 'Unread notifications count for the signed-in user.' })
