'use server'

import { revalidatePath } from 'next/cache'
import { z } from 'zod'
import { failure, success, type ActionResult } from '@/lib/action-result'
import { appCopy } from '@/lib/app-copy'
import { redirectOnAuthError, requireAuthenticatedApi } from '@/lib/api/auth-guard'
import { readApiError, type ApiErrorCode } from '@/lib/api/errors'
import { attempt } from '@/lib/attempt'
import { routes } from '@/lib/routes'
import { personsCopy } from '@/features/persons/copy'
import type {
  CreatedPersonWithLink,
  LinkRequestDetail,
  PendingLinkResult,
} from '@/features/persons/types'

const emailSchema = z.string().trim().pipe(z.email(personsCopy.linkErrors.emailInvalid))

const LINK_ERROR_MESSAGES: Partial<Record<ApiErrorCode, string>> = {
  CANNOT_LINK_SELF: personsCopy.linkErrors.cannotLinkSelf,
  PERSON_ALREADY_LINKED: personsCopy.linkErrors.personAlreadyLinked,
  USER_ALREADY_IN_PERSONS: personsCopy.linkErrors.userAlreadyInPersons,
  LINK_REQUEST_PENDING: personsCopy.linkErrors.linkRequestPending,
  INCOMING_LINK_REQUEST_EXISTS: personsCopy.linkErrors.incomingExists,
  LINK_REQUESTS_PAUSED: personsCopy.linkErrors.requestsPaused,
  LINK_REQUEST_NOT_PENDING: personsCopy.linkErrors.notPending,
  LINK_REQUEST_LIMIT_REACHED: personsCopy.linkErrors.linkLimitReached,
  EMAIL_INVITATION_LIMIT_REACHED: personsCopy.linkErrors.emailLimitReached,
  EMAIL_DELIVERY_FAILED: personsCopy.linkErrors.emailDeliveryFailed,
}

function mapLinkError(errorBody: unknown): ActionResult<never> {
  const apiError = readApiError(errorBody)
  return failure(LINK_ERROR_MESSAGES[apiError.code] ?? appCopy.errors.unexpected)
}

export async function sendLinkRequestForPersonAction(
  personId: string,
  userId: string,
): Promise<ActionResult<PendingLinkResult>> {
  const api = await requireAuthenticatedApi()
  const result = await attempt(() =>
    api.POST('/api/v1/persons/{personId}/link-request', {
      params: { path: { personId } },
      body: { userId },
    }),
  )
  if (result === null) {
    return failure(appCopy.errors.unexpected)
  }
  if (result.data === undefined) {
    redirectOnAuthError(result.response.status, result.error)
    return mapLinkError(result.error)
  }
  revalidatePath(routes.persons)
  revalidatePath(routes.personDetail(personId))
  return success(result.data)
}

export async function createPersonAndLinkAction(
  userId: string,
): Promise<ActionResult<CreatedPersonWithLink>> {
  const api = await requireAuthenticatedApi()
  const result = await attempt(() =>
    api.POST('/api/v1/persons/link-requests', {
      body: { userId },
    }),
  )
  if (result === null) {
    return failure(appCopy.errors.unexpected)
  }
  if (result.data === undefined) {
    redirectOnAuthError(result.response.status, result.error)
    return mapLinkError(result.error)
  }
  revalidatePath(routes.persons)
  return success(result.data)
}

export async function cancelLinkRequestAction(personId: string): Promise<ActionResult<null>> {
  const api = await requireAuthenticatedApi()
  const result = await attempt(() =>
    api.DELETE('/api/v1/persons/{personId}/link-request', {
      params: { path: { personId } },
    }),
  )
  if (result === null) {
    return failure(appCopy.errors.unexpected)
  }
  if (!result.response.ok) {
    redirectOnAuthError(result.response.status, result.error)
    return mapLinkError(result.error)
  }
  revalidatePath(routes.persons)
  revalidatePath(routes.personDetail(personId))
  return success(null)
}

export async function getLinkRequestDetailAction(
  linkRequestId: string,
): Promise<ActionResult<LinkRequestDetail>> {
  const api = await requireAuthenticatedApi()
  const result = await attempt(() =>
    api.GET('/api/v1/link-requests/{id}', {
      params: { path: { id: linkRequestId } },
    }),
  )
  if (result === null) {
    return failure(personsCopy.acceptModal.loadError)
  }
  if (result.data === undefined) {
    redirectOnAuthError(result.response.status, result.error)
    return failure(personsCopy.acceptModal.notPendingError)
  }
  return success(result.data)
}

export async function acceptLinkRequestAction(
  linkRequestId: string,
  body:
    | { mode: 'existing'; personId: string }
    | { mode: 'new'; nickname?: string | null; relationship?: string | null }
    | { mode: 'already_linked' },
): Promise<ActionResult<{ personId: string }>> {
  const api = await requireAuthenticatedApi()
  const result = await attempt(() =>
    api.POST('/api/v1/link-requests/{id}/accept', {
      params: { path: { id: linkRequestId } },
      body,
    }),
  )
  if (result === null) {
    return failure(appCopy.errors.unexpected)
  }
  if (result.data === undefined) {
    redirectOnAuthError(result.response.status, result.error)
    return mapLinkError(result.error)
  }
  revalidatePath(routes.persons)
  revalidatePath(routes.notifications)
  return success(result.data)
}

export async function declineLinkRequestAction(linkRequestId: string): Promise<ActionResult<null>> {
  const api = await requireAuthenticatedApi()
  const result = await attempt(() =>
    api.POST('/api/v1/link-requests/{id}/decline', {
      params: { path: { id: linkRequestId } },
    }),
  )
  if (result === null) {
    return failure(appCopy.errors.unexpected)
  }
  if (!result.response.ok) {
    redirectOnAuthError(result.response.status, result.error)
    return mapLinkError(result.error)
  }
  revalidatePath(routes.persons)
  revalidatePath(routes.notifications)
  return success(null)
}

export async function sendEmailInvitationAction(
  rawEmail: string,
  personId?: string,
): Promise<ActionResult<string>> {
  const parsed = emailSchema.safeParse(rawEmail)
  if (!parsed.success) {
    const message = parsed.error.issues[0]?.message ?? personsCopy.linkErrors.emailInvalid
    return failure(appCopy.validation.checkFields, { email: [message] })
  }
  const email = parsed.data.toLowerCase()
  const api = await requireAuthenticatedApi()
  const result = await attempt(() =>
    api.POST('/api/v1/email-invitations', {
      body: {
        email,
        ...(personId !== undefined && personId !== '' ? { personId } : {}),
      },
    }),
  )
  if (result === null) {
    return failure(appCopy.errors.unexpected)
  }
  if (result.data === undefined) {
    redirectOnAuthError(result.response.status, result.error)
    return mapLinkError(result.error)
  }
  return success(email)
}
