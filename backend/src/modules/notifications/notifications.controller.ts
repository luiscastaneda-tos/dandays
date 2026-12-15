import type {
  ListNotificationsQuery,
  ListNotificationsResult,
  NotificationsService,
} from './notifications.service'

export class NotificationsController {
  constructor(private readonly service: NotificationsService) {}

  list = (userId: string, query: ListNotificationsQuery): Promise<ListNotificationsResult> =>
    this.service.list(userId, query)

  unreadCount = async (userId: string): Promise<{ count: number }> => ({
    count: await this.service.unreadCount(userId),
  })

  markRead = (userId: string, notificationId: string): Promise<void> =>
    this.service.markRead(userId, notificationId)

  markAllRead = (userId: string): Promise<void> => this.service.markAllRead(userId)
}
