'use server'

import { revalidatePath } from 'next/cache'
import { z } from 'zod'
import { failure, success, type ActionResult } from '@/lib/action-result'
import { redirectOnAuthError, requireAuthenticatedApi } from '@/lib/api/auth-guard'
import { createApiClient } from '@/lib/api/client'
import { readApiError } from '@/lib/api/errors'
import { attempt } from '@/lib/attempt'
import { routes } from '@/lib/routes'
import { notificationsCopy } from '@/features/notifications/copy'
import type {
  NotificationFilterParam,
  NotificationsListData,
  SentInvitationsData,
} from '@/features/notifications/types'

const resendEmailSchema = z.string().trim().pipe(z.email(notificationsCopy.sent.emailInvalidError))

export type ResendEmailInvitationOutcome =
  | { readonly ok: true }
  | {
      readonly ok: false
      readonly code: 'VALIDATION_ERROR' | 'EMAIL_INVITATION_LIMIT_REACHED' | 'NOT_FOUND' | 'UNKNOWN'
      readonly message: string
    }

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

export async function getSentInvitationsAction(
  cursor?: string,
): Promise<ActionResult<SentInvitationsData>> {
  const api = await requireAuthenticatedApi()
  const result = await attempt(() =>
    api.GET('/api/v1/sent', {
      params: {
        query: cursor !== undefined ? { cursor } : {},
      },
    }),
  )
  if (result === null) {
    return failure(notificationsCopy.sent.errorTitle)
  }
  if (result.data === undefined) {
    redirectOnAuthError(result.response.status, result.error)
    return failure(notificationsCopy.sent.errorTitle)
  }
  return success(result.data)
}

export async function cancelSentLinkRequestAction(personId: string): Promise<ActionResult<null>> {
  const api = await requireAuthenticatedApi()
  const result = await attempt(() =>
    api.DELETE('/api/v1/persons/{personId}/link-request', {
      params: { path: { personId } },
    }),
  )
  if (result === null) {
    return failure(notificationsCopy.toasts.actionError)
  }
  if (!result.response.ok) {
    redirectOnAuthError(result.response.status, result.error)
    const apiError = readApiError(result.error)
    if (apiError.code === 'LINK_REQUEST_NOT_PENDING' || apiError.code === 'NOT_FOUND') {
      return failure(notificationsCopy.toasts.notPending)
    }
    return failure(notificationsCopy.toasts.actionError)
  }
  revalidatePath(routes.notifications)
  revalidatePath(routes.persons)
  revalidatePath(routes.personDetail(personId))
  return success(null)
}

export async function resendEmailInvitationAction(
  id: string,
  email?: string,
): Promise<ResendEmailInvitationOutcome> {
  let normalizedEmail: string | undefined
  if (email !== undefined) {
    const parsed = resendEmailSchema.safeParse(email)
    if (!parsed.success) {
      return {
        ok: false,
        code: 'VALIDATION_ERROR',
        message: parsed.error.issues[0]?.message ?? notificationsCopy.sent.emailInvalidError,
      }
    }
    normalizedEmail = parsed.data.toLowerCase()
  }

  const api = await requireAuthenticatedApi()
  const result = await attempt(() =>
    api.POST('/api/v1/email-invitations/{id}/resend', {
      params: { path: { id } },
      body: normalizedEmail !== undefined ? { email: normalizedEmail } : {},
    }),
  )
  if (result === null) {
    return { ok: false, code: 'UNKNOWN', message: notificationsCopy.toasts.actionError }
  }
  if (result.data === undefined) {
    redirectOnAuthError(result.response.status, result.error)
    const apiError = readApiError(result.error)
    if (apiError.code === 'EMAIL_INVITATION_LIMIT_REACHED') {
      return {
        ok: false,
        code: 'EMAIL_INVITATION_LIMIT_REACHED',
        message: notificationsCopy.sent.limitReachedError,
      }
    }
    if (apiError.code === 'VALIDATION_ERROR') {
      return {
        ok: false,
        code: 'VALIDATION_ERROR',
        message: notificationsCopy.sent.emailMismatchError,
      }
    }
    if (apiError.code === 'NOT_FOUND') {
      return {
        ok: false,
        code: 'NOT_FOUND',
        message: notificationsCopy.sent.emailNotFoundError,
      }
    }
    if (apiError.code === 'EMAIL_DELIVERY_FAILED') {
      return {
        ok: false,
        code: 'UNKNOWN',
        message: notificationsCopy.sent.emailDeliveryFailedError,
      }
    }
    return { ok: false, code: 'UNKNOWN', message: notificationsCopy.toasts.actionError }
  }
  revalidatePath(routes.notifications)
  return { ok: true }
}

export async function dismissEmailInvitationAction(id: string): Promise<ActionResult<null>> {
  const api = await requireAuthenticatedApi()
  const result = await attempt(() =>
    api.DELETE('/api/v1/email-invitations/{id}', {
      params: { path: { id } },
    }),
  )
  if (result === null) {
    return failure(notificationsCopy.toasts.actionError)
  }
  if (!result.response.ok) {
    redirectOnAuthError(result.response.status, result.error)
    const apiError = readApiError(result.error)
    if (apiError.code === 'NOT_FOUND') {
      return failure(notificationsCopy.sent.emailNotFoundError)
    }
    return failure(notificationsCopy.toasts.actionError)
  }
  revalidatePath(routes.notifications)
  return success(null)
}
