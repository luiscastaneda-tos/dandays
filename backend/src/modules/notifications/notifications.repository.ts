import type { NotificationEvent } from '../../shared/notifications/notifications-publisher'
import type {
  ListNotificationsQuery,
  MemoryLikedEvent,
  MemoryMediaAddedEvent,
  StoredListNotificationsResult,
} from './notifications.service'

export interface NotificationsRepository {
  listByUser(userId: string, query: ListNotificationsQuery): Promise<StoredListNotificationsResult>
  countUnread(userId: string): Promise<number>
  markRead(userId: string, notificationId: string): Promise<boolean>
  markAllRead(userId: string): Promise<void>
  create(event: NotificationEvent): Promise<void>
  addToMediaGroup(event: MemoryMediaAddedEvent, openSince: Date): Promise<void>
  createMemoryLikeIfNotRecent(event: MemoryLikedEvent, since: Date): Promise<void>
}
