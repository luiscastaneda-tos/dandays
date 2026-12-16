'use server'

import { revalidatePath } from 'next/cache'
import { failure, success, type ActionResult } from '@/lib/action-result'
import { redirectOnAuthError, requireAuthenticatedApi } from '@/lib/api/auth-guard'
import { readApiError, type ApiErrorCode } from '@/lib/api/errors'
import { attempt } from '@/lib/attempt'
import { routes } from '@/lib/routes'
import { membershipCopy } from '@/features/membership/copy'
import type {
  AddAddonResult,
  AddonPreviewData,
  BillingInterval,
  BillingPortalFlow,
  InvitablePersonItem,
  MembershipSummaryData,
  SentFamilyInvitationItem,
} from '@/features/membership/types'

const MEMBERSHIP_ERROR_MESSAGES: Partial<Record<ApiErrorCode, string>> = {
  NOT_SUBSCRIPTION_OWNER: membershipCopy.errors.notOwner,
  PERSON_NOT_LINKED: membershipCopy.errors.personNotLinked,
  ALREADY_IN_PLAN: membershipCopy.errors.alreadyInPlan,
  ALREADY_IN_ANOTHER_FAMILY: membershipCopy.errors.alreadyInAnotherFamily,
  FAMILY_INVITATION_PENDING: membershipCopy.errors.invitationPending,
  FAMILY_INVITATION_NOT_PENDING: membershipCopy.errors.invitationNotPending,
  HAS_PAID_PLAN: membershipCopy.errors.hasPaidPlan,
  PLAN_LIMIT_REACHED: membershipCopy.errors.seatsFull,
  CANNOT_REMOVE_OWNER: membershipCopy.errors.cannotRemoveOwner,
  PAYMENT_FAILED: membershipCopy.errors.paymentFailed,
  BILLING_UNAVAILABLE: membershipCopy.errors.billingUnavailable,
}

function mapMembershipError(errorBody: unknown): ActionResult<never> {
  const apiError = readApiError(errorBody)
  return failure(MEMBERSHIP_ERROR_MESSAGES[apiError.code] ?? membershipCopy.errors.unexpected)
}

function revalidateMembershipPaths() {
  revalidatePath(routes.accountBilling)
  revalidatePath(routes.accountPlans)
  revalidatePath(routes.notifications)
  revalidatePath('/', 'layout')
}

export async function refreshMembershipSummaryAction(): Promise<
  ActionResult<MembershipSummaryData>
> {
  const api = await requireAuthenticatedApi()
  const result = await attempt(() => api.GET('/api/v1/membership'))
  if (result === null) {
    return failure(membershipCopy.common.errorDescription)
  }
  if (result.data === undefined) {
    redirectOnAuthError(result.response.status, result.error)
    return mapMembershipError(result.error)
  }
  return success(result.data)
}

export async function createCheckoutAction(
  planKey: 'personal' | 'family',
  interval: BillingInterval,
): Promise<ActionResult<{ readonly url: string }>> {
  const api = await requireAuthenticatedApi()
  const result = await attempt(() =>
    api.POST('/api/v1/billing/checkout', {
      body: { planKey, interval },
    }),
  )
  if (result === null) {
    return failure(membershipCopy.errors.unexpected)
  }
  if (result.data === undefined) {
    redirectOnAuthError(result.response.status, result.error)
    return mapMembershipError(result.error)
  }
  return success(result.data)
}

export async function createPortalAction(
  flow?: BillingPortalFlow,
): Promise<ActionResult<{ readonly url: string }>> {
  const api = await requireAuthenticatedApi()
  const result = await attempt(() =>
    api.POST('/api/v1/billing/portal', {
      body: flow !== undefined ? { flow } : {},
    }),
  )
  if (result === null) {
    return failure(membershipCopy.errors.unexpected)
  }
  if (result.data === undefined) {
    redirectOnAuthError(result.response.status, result.error)
    return mapMembershipError(result.error)
  }
  return success(result.data)
}

export async function previewAddonAction(
  addonId: string,
  quantity = 1,
): Promise<ActionResult<AddonPreviewData>> {
  const api = await requireAuthenticatedApi()
  const result = await attempt(() =>
    api.POST('/api/v1/membership/addons/preview', {
      body: { addonId, quantity },
    }),
  )
  if (result === null) {
    return failure(membershipCopy.addons.addModal.previewError)
  }
  if (result.data === undefined) {
    redirectOnAuthError(result.response.status, result.error)
    return mapMembershipError(result.error)
  }
  return success(result.data)
}

export async function applyAddonAction(
  addonId: string,
  quantity: number,
  previewProrationDate: number,
): Promise<ActionResult<AddAddonResult> & { readonly paymentFailed?: boolean }> {
  const api = await requireAuthenticatedApi()
  const result = await attempt(() =>
    api.POST('/api/v1/membership/addons', {
      body: { addonId, quantity, previewProrationDate },
    }),
  )
  if (result === null) {
    return failure(membershipCopy.errors.unexpected)
  }
  if (result.data === undefined) {
    redirectOnAuthError(result.response.status, result.error)
    const apiError = readApiError(result.error)
    return {
      ...mapMembershipError(result.error),
      paymentFailed: apiError.code === 'PAYMENT_FAILED',
    }
  }
  revalidateMembershipPaths()
  return success(result.data)
}

export async function removeAddonAction(subscriptionAddonId: string): Promise<ActionResult<null>> {
  const api = await requireAuthenticatedApi()
  const result = await attempt(() =>
    api.DELETE('/api/v1/membership/addons/{subscriptionAddonId}', {
      params: { path: { subscriptionAddonId } },
    }),
  )
  if (result === null) {
    return failure(membershipCopy.errors.unexpected)
  }
  if (!result.response.ok) {
    redirectOnAuthError(result.response.status, result.error)
    return mapMembershipError(result.error)
  }
  revalidateMembershipPaths()
  return success(null)
}

export async function keepAddonAction(subscriptionAddonId: string): Promise<ActionResult<null>> {
  const api = await requireAuthenticatedApi()
  const result = await attempt(() =>
    api.POST('/api/v1/membership/addons/{subscriptionAddonId}/keep', {
      params: { path: { subscriptionAddonId } },
    }),
  )
  if (result === null) {
    return failure(membershipCopy.errors.unexpected)
  }
  if (!result.response.ok) {
    redirectOnAuthError(result.response.status, result.error)
    return mapMembershipError(result.error)
  }
  revalidateMembershipPaths()
  return success(null)
}

export async function listInvitablePersonsAction(): Promise<ActionResult<InvitablePersonItem[]>> {
  const api = await requireAuthenticatedApi()
  const result = await attempt(() => api.GET('/api/v1/membership/invitable-persons'))
  if (result === null) {
    return failure(membershipCopy.family.inviteModal.loadError)
  }
  if (result.data === undefined) {
    redirectOnAuthError(result.response.status, result.error)
    return mapMembershipError(result.error)
  }
  return success(result.data.items)
}

export async function createFamilyInvitationAction(
  personId: string,
): Promise<ActionResult<SentFamilyInvitationItem>> {
  const api = await requireAuthenticatedApi()
  const result = await attempt(() =>
    api.POST('/api/v1/membership/invitations', {
      body: { personId },
    }),
  )
  if (result === null) {
    return failure(membershipCopy.errors.unexpected)
  }
  if (result.data === undefined) {
    redirectOnAuthError(result.response.status, result.error)
    return mapMembershipError(result.error)
  }
  revalidateMembershipPaths()
  return success(result.data)
}

export async function cancelFamilyInvitationAction(
  invitationId: string,
): Promise<ActionResult<null>> {
  const api = await requireAuthenticatedApi()
  const result = await attempt(() =>
    api.DELETE('/api/v1/membership/invitations/{invitationId}', {
      params: { path: { invitationId } },
    }),
  )
  if (result === null) {
    return failure(membershipCopy.errors.unexpected)
  }
  if (!result.response.ok) {
    redirectOnAuthError(result.response.status, result.error)
    return mapMembershipError(result.error)
  }
  revalidateMembershipPaths()
  return success(null)
}

export async function acceptFamilyInvitationAction(
  invitationId: string,
): Promise<ActionResult<MembershipSummaryData>> {
  const api = await requireAuthenticatedApi()
  const result = await attempt(() =>
    api.POST('/api/v1/membership/invitations/{invitationId}/accept', {
      params: { path: { invitationId } },
    }),
  )
  if (result === null) {
    return failure(membershipCopy.errors.unexpected)
  }
  if (result.data === undefined) {
    redirectOnAuthError(result.response.status, result.error)
    return mapMembershipError(result.error)
  }
  revalidateMembershipPaths()
  return success(result.data)
}

export async function declineFamilyInvitationAction(
  invitationId: string,
): Promise<ActionResult<null>> {
  const api = await requireAuthenticatedApi()
  const result = await attempt(() =>
    api.POST('/api/v1/membership/invitations/{invitationId}/decline', {
      params: { path: { invitationId } },
    }),
  )
  if (result === null) {
    return failure(membershipCopy.errors.unexpected)
  }
  if (!result.response.ok) {
    redirectOnAuthError(result.response.status, result.error)
    return mapMembershipError(result.error)
  }
  revalidateMembershipPaths()
  return success(null)
}

export async function removeFamilyMemberAction(userId: string): Promise<ActionResult<null>> {
  const api = await requireAuthenticatedApi()
  const result = await attempt(() =>
    api.DELETE('/api/v1/membership/members/{userId}', {
      params: { path: { userId } },
    }),
  )
  if (result === null) {
    return failure(membershipCopy.errors.unexpected)
  }
  if (!result.response.ok) {
    redirectOnAuthError(result.response.status, result.error)
    return mapMembershipError(result.error)
  }
  revalidateMembershipPaths()
  return success(null)
}

export async function leaveFamilyPlanAction(): Promise<ActionResult<null>> {
  const api = await requireAuthenticatedApi()
  const result = await attempt(() => api.POST('/api/v1/membership/leave'))
  if (result === null) {
    return failure(membershipCopy.errors.unexpected)
  }
  if (!result.response.ok) {
    redirectOnAuthError(result.response.status, result.error)
    return mapMembershipError(result.error)
  }
  revalidateMembershipPaths()
  return success(null)
}
