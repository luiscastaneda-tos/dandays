import 'server-only'
import { redirectOnAuthError, requireAuthenticatedApi } from '@/lib/api/auth-guard'
import { attempt } from '@/lib/attempt'
import type {
  BillingInvoiceItem,
  MembershipCatalogData,
  MembershipSummaryData,
} from '@/features/membership/types'

export type MembershipSummaryLoad =
  { readonly status: 'ok'; readonly data: MembershipSummaryData } | { readonly status: 'error' }

export type MembershipCatalogLoad =
  { readonly status: 'ok'; readonly data: MembershipCatalogData } | { readonly status: 'error' }

export async function loadMembershipSummary(): Promise<MembershipSummaryLoad> {
  const api = await requireAuthenticatedApi()
  const result = await attempt(() => api.GET('/api/v1/membership'))
  if (result === null) {
    return { status: 'error' }
  }
  if (result.data === undefined) {
    redirectOnAuthError(result.response.status, result.error)
    return { status: 'error' }
  }
  return { status: 'ok', data: result.data }
}

export async function loadMembershipCatalog(): Promise<MembershipCatalogLoad> {
  const api = await requireAuthenticatedApi()
  const result = await attempt(() => api.GET('/api/v1/membership/catalog'))
  if (result === null) {
    return { status: 'error' }
  }
  if (result.data === undefined) {
    redirectOnAuthError(result.response.status, result.error)
    return { status: 'error' }
  }
  return { status: 'ok', data: result.data }
}

export async function loadMembershipInvoices(limit = 3): Promise<readonly BillingInvoiceItem[]> {
  const api = await requireAuthenticatedApi()
  const result = await attempt(() =>
    api.GET('/api/v1/billing/invoices', { params: { query: { limit } } }),
  )
  if (result === null || result.data === undefined) {
    return []
  }
  return result.data.items
}
