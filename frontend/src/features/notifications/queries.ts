import 'server-only'
import { redirectOnAuthError, requireAuthenticatedApi } from '@/lib/api/auth-guard'
import { attempt } from '@/lib/attempt'
import type {
  NotificationFilterParam,
  NotificationsListData,
  SentInvitationsData,
} from '@/features/notifications/types'

export type NotificationsPageLoad =
  { readonly ok: true; readonly data: NotificationsListData } | { readonly ok: false }

export type SentInvitationsLoad =
  { readonly ok: true; readonly data: SentInvitationsData } | { readonly ok: false }

export async function loadNotificationsPage(
  filter: NotificationFilterParam,
): Promise<NotificationsPageLoad> {
  const api = await requireAuthenticatedApi()
  const result = await attempt(() =>
    api.GET('/api/v1/notifications', {
      params: { query: { filter, limit: 20 } },
    }),
  )
  if (result === null) {
    return { ok: false }
  }
  if (result.data === undefined) {
    redirectOnAuthError(result.response.status, result.error)
    return { ok: false }
  }
  return { ok: true, data: result.data }
}

const LATEST_NOTIFICATIONS_LIMIT = 4

export async function loadLatestNotifications(): Promise<NotificationsPageLoad> {
  const api = await requireAuthenticatedApi()
  const result = await attempt(() =>
    api.GET('/api/v1/notifications', {
      params: { query: { filter: 'all', limit: LATEST_NOTIFICATIONS_LIMIT } },
    }),
  )
  if (result === null) {
    return { ok: false }
  }
  if (result.data === undefined) {
    redirectOnAuthError(result.response.status, result.error)
    return { ok: false }
  }
  return { ok: true, data: result.data }
}

export async function getSentInvitations(): Promise<SentInvitationsLoad> {
  const api = await requireAuthenticatedApi()
  const result = await attempt(() => api.GET('/api/v1/sent'))
  if (result === null) {
    return { ok: false }
  }
  if (result.data === undefined) {
    redirectOnAuthError(result.response.status, result.error)
    return { ok: false }
  }
  return { ok: true, data: result.data }
}
