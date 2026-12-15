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

export interface NotificationsPublisher {
  publish(event: NotificationEvent): Promise<void>
}
