import 'server-only'
import { redirect } from 'next/navigation'
import { createApiClient } from '@/lib/api/client'
import { readApiError } from '@/lib/api/errors'
import { attempt } from '@/lib/attempt'
import { routes } from '@/lib/routes'
import type { NotificationFilterParam, NotificationsListData } from '@/features/notifications/types'

export type NotificationsPageLoad =
  { readonly ok: true; readonly data: NotificationsListData } | { readonly ok: false }

export async function loadNotificationsPage(
  filter: NotificationFilterParam,
): Promise<NotificationsPageLoad> {
  const client = await createApiClient()
  if (client.status === 'unauthenticated') {
    redirect(routes.authSignOut)
  }
  const result = await attempt(() =>
    client.api.GET('/api/v1/notifications', {
      params: { query: { filter, limit: 20 } },
    }),
  )
  if (result === null) {
    return { ok: false }
  }
  if (result.data === undefined) {
    const apiError = readApiError(result.error)
    if (result.response.status === 401 || apiError.code === 'UNAUTHORIZED') {
      redirect(routes.authSignOut)
    }
    if (apiError.code === 'ONBOARDING_REQUIRED') {
      redirect(routes.onboarding)
    }
    return { ok: false }
  }
  return { ok: true, data: result.data }
}

const LATEST_NOTIFICATIONS_LIMIT = 4

export async function loadLatestNotifications(): Promise<NotificationsPageLoad> {
  const client = await createApiClient()
  if (client.status === 'unauthenticated') {
    redirect(routes.authSignOut)
  }
  const result = await attempt(() =>
    client.api.GET('/api/v1/notifications', {
      params: { query: { filter: 'all', limit: LATEST_NOTIFICATIONS_LIMIT } },
    }),
  )
  if (result === null) {
    return { ok: false }
  }
  if (result.data === undefined) {
    const apiError = readApiError(result.error)
    if (result.response.status === 401 || apiError.code === 'UNAUTHORIZED') {
      redirect(routes.authSignOut)
    }
    if (apiError.code === 'ONBOARDING_REQUIRED') {
      redirect(routes.onboarding)
    }
    return { ok: false }
  }
  return { ok: true, data: result.data }
}
