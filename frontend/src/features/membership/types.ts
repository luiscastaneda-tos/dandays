import type { paths } from '@/lib/api/schema'

export type MembershipSummaryData =
  paths['/api/v1/membership']['get']['responses'][200]['content']['application/json']

export type MembershipCatalogData =
  paths['/api/v1/membership/catalog']['get']['responses'][200]['content']['application/json']

export type InvitablePersonsData =
  paths['/api/v1/membership/invitable-persons']['get']['responses'][200]['content']['application/json']

export type BillingInvoicesData =
  paths['/api/v1/billing/invoices']['get']['responses'][200]['content']['application/json']

export type AddonPreviewData =
  paths['/api/v1/membership/addons/preview']['post']['responses'][200]['content']['application/json']

export type AddAddonResult =
  paths['/api/v1/membership/addons']['post']['responses'][200]['content']['application/json']

export type InvitablePersonItem = InvitablePersonsData['items'][number]
export type SentFamilyInvitationItem = MembershipSummaryData['invitations'][number]
export type ReceivedFamilyInvitationItem = MembershipSummaryData['receivedInvitations'][number]
export type MembershipMemberData = MembershipSummaryData['members'][number]
export type MembershipAddonData = MembershipSummaryData['addons'][number]
export type BillingSummaryData = NonNullable<MembershipSummaryData['billing']>
export type BillingInvoiceItem = BillingInvoicesData['items'][number]
export type CatalogAddonItem = MembershipCatalogData['addons'][number]
export type BillingInterval = 'month' | 'year'
export type BillingPortalFlow = 'payment_method' | 'update_plan' | 'cancel'
