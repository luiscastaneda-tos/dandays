import { defineRoute, type RouteDefinition } from '../../shared/http/contract/define-route'
import type { NotificationsController } from './notifications.controller'
import {
  listNotificationsQuerySchema,
  notificationParamsSchema,
  notificationsListSchema,
  unreadCountSchema,
} from './notifications.schemas'

export function createNotificationsRoutes(controller: NotificationsController): RouteDefinition[] {
  return [
    defineRoute({
      method: 'get',
      path: '/notifications',
      summary: 'List notifications for the signed-in user',
      tags: ['notifications'],
      auth: true,
      request: { query: listNotificationsQuerySchema },
      response: {
        status: 200,
        description: 'Notifications with live hydrated targets and counts.',
        schema: notificationsListSchema,
      },
      handler: ({ auth, query }) => controller.list(auth.userId, query),
    }),
    defineRoute({
      method: 'get',
      path: '/notifications/unread-count',
      summary: 'Get unread notification count',
      tags: ['notifications'],
      auth: true,
      response: {
        status: 200,
        description: 'Number of unread notifications.',
        schema: unreadCountSchema,
      },
      handler: ({ auth }) => controller.unreadCount(auth.userId),
    }),
    defineRoute({
      method: 'post',
      path: '/notifications/read-all',
      summary: 'Mark all notifications as read',
      tags: ['notifications'],
      auth: true,
      response: {
        status: 204,
        description: 'All notifications marked as read.',
      },
      handler: ({ auth }) => controller.markAllRead(auth.userId),
    }),
    defineRoute({
      method: 'post',
      path: '/notifications/:id/read',
      summary: 'Mark a notification as read',
      tags: ['notifications'],
      auth: true,
      request: { params: notificationParamsSchema },
      response: {
        status: 204,
        description: 'Notification marked as read.',
      },
      errors: ['NOT_FOUND'],
      handler: ({ auth, params }) => controller.markRead(auth.userId, params.id),
    }),
  ]
}
