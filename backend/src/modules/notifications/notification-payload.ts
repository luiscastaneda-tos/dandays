import { z } from 'zod'
import type { NotificationEvent } from '../../shared/notifications/notifications-publisher'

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

export type InvitationReceivedPayload = z.output<typeof invitationReceivedPayloadSchema>
export type InvitationAcceptedPayload = z.output<typeof invitationAcceptedPayloadSchema>
export type FolderSharedPayload = z.output<typeof folderSharedPayloadSchema>
export type MemorySharedPayload = z.output<typeof memorySharedPayloadSchema>

export function buildNotificationPayload(
  event: NotificationEvent,
):
  | InvitationReceivedPayload
  | InvitationAcceptedPayload
  | FolderSharedPayload
  | MemorySharedPayload {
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
  }
}
