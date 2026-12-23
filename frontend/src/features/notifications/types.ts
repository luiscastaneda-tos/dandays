import type { paths } from '@/lib/api/schema'

export type NotificationsListData =
  paths['/api/v1/notifications']['get']['responses'][200]['content']['application/json']

export type NotificationItem = NotificationsListData['items'][number]

export type NotificationFilterParam = NonNullable<
  NonNullable<paths['/api/v1/notifications']['get']['parameters']['query']>['filter']
>

export type NotificationUrlFilter = 'todos' | 'sin-leer' | 'solicitudes' | 'enviadas'

export type SentInvitationsData =
  paths['/api/v1/sent']['get']['responses'][200]['content']['application/json']

export type SentLinkRequestItem = SentInvitationsData['linkRequests'][number]

export type SentEmailInvitationItem = SentInvitationsData['emailInvitations'][number]

export function parseUrlFilter(raw: string | undefined): NotificationUrlFilter {
  if (raw === 'sin-leer' || raw === 'solicitudes' || raw === 'enviadas') {
    return raw
  }
  return 'todos'
}

export function urlFilterToApiParam(
  filter: Exclude<NotificationUrlFilter, 'enviadas'>,
): NotificationFilterParam {
  switch (filter) {
    case 'sin-leer':
      return 'unread'
    case 'solicitudes':
      return 'requests'
    case 'todos':
      return 'all'
  }
}
