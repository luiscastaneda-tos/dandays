'use server'

import { revalidatePath } from 'next/cache'
import { failure, success, type ActionResult } from '@/lib/action-result'
import { redirectOnAuthError, requireAuthenticatedApi } from '@/lib/api/auth-guard'
import { createApiClient } from '@/lib/api/client'
import { readApiError } from '@/lib/api/errors'
import { attempt } from '@/lib/attempt'
import { routes } from '@/lib/routes'
import { notificationsCopy } from '@/features/notifications/copy'
import type { NotificationFilterParam, NotificationsListData } from '@/features/notifications/types'

export async function getUnreadNotificationsCountAction(): Promise<number | null> {
  const client = await createApiClient()
  if (client.status === 'unauthenticated') {
    return null
  }
  const result = await attempt(() => client.api.GET('/api/v1/notifications/unread-count'))
  if (result === null || result.data === undefined) {
    return null
  }
  return result.data.count
}

export async function listNotificationsAction(input: {
  filter: NotificationFilterParam
  limit?: number
  cursor?: string
}): Promise<ActionResult<NotificationsListData>> {
  const api = await requireAuthenticatedApi()
  const result = await attempt(() =>
    api.GET('/api/v1/notifications', {
      params: {
        query: {
          filter: input.filter,
          limit: input.limit ?? 20,
          ...(input.cursor !== undefined ? { cursor: input.cursor } : {}),
        },
      },
    }),
  )
  if (result === null) {
    return failure(notificationsCopy.states.errorTitle)
  }
  if (result.data === undefined) {
    redirectOnAuthError(result.response.status, result.error)
    return failure(notificationsCopy.states.errorTitle)
  }
  return success(result.data)
}

export async function markNotificationReadAction(
  notificationId: string,
): Promise<ActionResult<null>> {
  const api = await requireAuthenticatedApi()
  const result = await attempt(() =>
    api.POST('/api/v1/notifications/{id}/read', {
      params: { path: { id: notificationId } },
    }),
  )
  if (result === null) {
    return failure(notificationsCopy.toasts.actionError)
  }
  if (!result.response.ok) {
    redirectOnAuthError(result.response.status, result.error)
    return failure(notificationsCopy.toasts.actionError)
  }
  return success(null)
}

export async function markAllNotificationsReadAction(): Promise<ActionResult<null>> {
  const api = await requireAuthenticatedApi()
  const result = await attempt(() => api.POST('/api/v1/notifications/read-all'))
  if (result === null) {
    return failure(notificationsCopy.toasts.actionError)
  }
  if (!result.response.ok) {
    redirectOnAuthError(result.response.status, result.error)
    return failure(notificationsCopy.toasts.actionError)
  }
  revalidatePath(routes.notifications)
  return success(null)
}

export async function declineLinkRequestFromNotificationAction(
  linkRequestId: string,
): Promise<ActionResult<null>> {
  const api = await requireAuthenticatedApi()
  const result = await attempt(() =>
    api.POST('/api/v1/link-requests/{id}/decline', {
      params: { path: { id: linkRequestId } },
    }),
  )
  if (result === null) {
    return failure(notificationsCopy.toasts.actionError)
  }
  if (!result.response.ok) {
    redirectOnAuthError(result.response.status, result.error)
    const apiError = readApiError(result.error)
    if (apiError.code === 'LINK_REQUEST_NOT_PENDING') {
      return failure(notificationsCopy.toasts.notPending)
    }
    return failure(notificationsCopy.toasts.actionError)
  }
  revalidatePath(routes.notifications)
  revalidatePath(routes.persons)
  return success(null)
}

export async function acceptFamilyInvitationFromNotificationAction(
  invitationId: string,
): Promise<ActionResult<null>> {
  const api = await requireAuthenticatedApi()
  const result = await attempt(() =>
    api.POST('/api/v1/membership/invitations/{invitationId}/accept', {
      params: { path: { invitationId } },
    }),
  )
  if (result === null) {
    return failure(notificationsCopy.toasts.actionError)
  }
  if (!result.response.ok) {
    redirectOnAuthError(result.response.status, result.error)
    const apiError = readApiError(result.error)
    if (apiError.code === 'FAMILY_INVITATION_NOT_PENDING') {
      return failure(notificationsCopy.toasts.familyNotPending)
    }
    if (apiError.code === 'HAS_PAID_PLAN') {
      return failure(notificationsCopy.toasts.familyBlockedPaidPlan)
    }
    if (apiError.code === 'ALREADY_IN_ANOTHER_FAMILY') {
      return failure(notificationsCopy.toasts.familyBlockedOtherFamily)
    }
    return failure(notificationsCopy.toasts.actionError)
  }
  revalidatePath(routes.notifications)
  revalidatePath(routes.accountBilling)
  revalidatePath('/', 'layout')
  return success(null)
}

export async function declineFamilyInvitationFromNotificationAction(
  invitationId: string,
): Promise<ActionResult<null>> {
  const api = await requireAuthenticatedApi()
  const result = await attempt(() =>
    api.POST('/api/v1/membership/invitations/{invitationId}/decline', {
      params: { path: { invitationId } },
    }),
  )
  if (result === null) {
    return failure(notificationsCopy.toasts.actionError)
  }
  if (!result.response.ok) {
    redirectOnAuthError(result.response.status, result.error)
    const apiError = readApiError(result.error)
    if (apiError.code === 'FAMILY_INVITATION_NOT_PENDING') {
      return failure(notificationsCopy.toasts.familyNotPending)
    }
    return failure(notificationsCopy.toasts.actionError)
  }
  revalidatePath(routes.notifications)
  revalidatePath(routes.accountBilling)
  return success(null)
}
