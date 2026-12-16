import type { BillingSummaryData } from '../../shared/billing/payment-gateway'
import type { FeatureKey, LimitKey } from '../../shared/entitlements/entitlement-keys'

export type MembershipRole = 'owner' | 'member'
export type BillingIntervalValue = 'month' | 'year'
export type SubscriptionStatusValue = 'active' | 'past_due' | 'canceled'
export type InvitablePersonStatus = 'available' | 'in_plan' | 'invited'
export type ReceivedInvitationBlockedReason = 'none' | 'paid_plan' | 'other_family_plan'

export interface StoredUserIdentity {
  readonly userId: string
  readonly username: string
  readonly displayName: string
  readonly avatarPath: string | null
}

export interface StoredMemberUsage {
  readonly accountId: string
  readonly user: StoredUserIdentity
  readonly role: MembershipRole
  readonly joinedAt: string
  readonly usedBytes: number
}

export interface StoredSentFamilyInvitation {
  readonly id: string
  readonly user: StoredUserIdentity
  readonly sentAt: string
}

export interface StoredReceivedFamilyInvitation {
  readonly id: string
  readonly from: StoredUserIdentity
  readonly planName: string
  readonly sentAt: string
}

export interface StoredSubscriptionAddon {
  readonly id: string
  readonly addonKey: string
  readonly name: string
  readonly limitKey: string
  readonly bytes: number
  readonly quantity: number
  readonly cancelAtPeriodEnd: boolean
  readonly since: string
}

export interface StoredMembershipContext {
  readonly subscriptionId: string
  readonly stripeCustomerId: string | null
  readonly stripeSubscriptionId: string | null
  readonly role: MembershipRole
  readonly plan: {
    readonly key: string
    readonly name: string
    readonly status: SubscriptionStatusValue
    readonly interval: BillingIntervalValue | null
    readonly currentPeriodEnd: string | null
    readonly cancelAtPeriodEnd: boolean
    readonly storageBytes: number
    readonly maxAccounts: number
    readonly hasStorageAddonsFeature: boolean
  }
  readonly owner: StoredUserIdentity
  readonly members: readonly StoredMemberUsage[]
  readonly sentInvitations: readonly StoredSentFamilyInvitation[]
  readonly receivedInvitations: readonly StoredReceivedFamilyInvitation[]
  readonly addons: readonly StoredSubscriptionAddon[]
  readonly blockedReason: ReceivedInvitationBlockedReason
}

export interface StoredInvitablePerson {
  readonly personId: string
  readonly userId: string
  readonly username: string
  readonly displayName: string
  readonly relationship: string | null
  readonly avatarPath: string | null
  readonly status: InvitablePersonStatus
}

export interface MembershipUserSummary {
  readonly userId: string
  readonly displayName: string
  readonly avatarUrl: string | null
}

export interface MembershipMemberUsage {
  readonly userId: string
  readonly displayName: string
  readonly avatarUrl: string | null
  readonly usedBytes: number
  readonly isMe: boolean
}

export interface MembershipMemberItem {
  readonly userId: string
  readonly username: string
  readonly displayName: string
  readonly avatarUrl: string | null
  readonly role: MembershipRole
  readonly joinedAt: string
}

export interface SentFamilyInvitation {
  readonly id: string
  readonly user: {
    readonly userId: string
    readonly username: string
    readonly displayName: string
    readonly avatarUrl: string | null
  }
  readonly sentAt: string
}

export interface ReceivedFamilyInvitation {
  readonly id: string
  readonly from: MembershipUserSummary
  readonly planName: string
  readonly sentAt: string
  readonly blockedReason: ReceivedInvitationBlockedReason
}

export interface MembershipAddonItem {
  readonly id: string
  readonly addonKey: string
  readonly name: string
  readonly bytes: number
  readonly quantity: number
  readonly cancelAtPeriodEnd: boolean
  readonly since: string
}

export interface MembershipSummary {
  readonly role: MembershipRole
  readonly plan: {
    readonly key: string
    readonly name: string
    readonly status: SubscriptionStatusValue
    readonly interval: BillingIntervalValue | null
    readonly currentPeriodEnd: string | null
    readonly cancelAtPeriodEnd: boolean
  }
  readonly owner: MembershipUserSummary
  readonly storage: {
    readonly usedBytes: number
    readonly limitBytes: number
    readonly planBytes: number
    readonly extraBytes: number
    readonly byMember: readonly MembershipMemberUsage[]
  }
  readonly seats: {
    readonly used: number
    readonly pending: number
    readonly max: number
  }
  readonly members: readonly MembershipMemberItem[]
  readonly invitations: readonly SentFamilyInvitation[]
  readonly receivedInvitations: readonly ReceivedFamilyInvitation[]
  readonly addons: readonly MembershipAddonItem[]
  readonly canAddStorage: boolean
  readonly billingEnabled: boolean
  readonly billing: BillingSummaryData | null
}

export interface CatalogPrice {
  readonly id: string
  readonly interval: BillingIntervalValue
  readonly amountCents: number
  readonly currency: string
}

export interface CatalogPlan {
  readonly id: string
  readonly key: string
  readonly name: string
  readonly limits: Readonly<Partial<Record<LimitKey, number>>>
  readonly features: readonly FeatureKey[]
  readonly prices: readonly CatalogPrice[]
}

export interface CatalogAddon {
  readonly id: string
  readonly key: string
  readonly name: string
  readonly limitKey: LimitKey
  readonly value: number
  readonly prices: readonly CatalogPrice[]
}

export interface MembershipCatalog {
  readonly plans: readonly CatalogPlan[]
  readonly addons: readonly CatalogAddon[]
}

export interface InvitablePerson {
  readonly personId: string
  readonly userId: string
  readonly username: string
  readonly displayName: string
  readonly relationship: string | null
  readonly avatarUrl: string | null
  readonly status: InvitablePersonStatus
}

export type CreateInvitationOutcome =
  | {
      readonly status: 'created'
      readonly invitation: StoredSentFamilyInvitation
      readonly toUserId: string
    }
  | { readonly status: 'not_owner' }
  | { readonly status: 'feature_not_in_plan' }
  | { readonly status: 'person_not_found' }
  | { readonly status: 'person_not_linked' }
  | { readonly status: 'already_in_plan' }
  | { readonly status: 'invitation_pending' }
  | { readonly status: 'seats_full'; readonly used: number; readonly max: number }

export type CancelInvitationOutcome =
  | { readonly status: 'canceled' }
  | { readonly status: 'not_owner' }
  | { readonly status: 'not_found' }
  | { readonly status: 'not_pending' }

export type AcceptInvitationOutcome =
  | {
      readonly status: 'accepted'
      readonly ownerUserId: string
      readonly subscriptionId: string
    }
  | { readonly status: 'not_found' }
  | { readonly status: 'not_pending' }
  | { readonly status: 'has_paid_plan' }
  | { readonly status: 'already_in_another_family' }
  | { readonly status: 'seats_full'; readonly used: number; readonly max: number }

export type DeclineInvitationOutcome =
  | { readonly status: 'declined' }
  | { readonly status: 'not_found' }
  | { readonly status: 'not_pending' }

export type RemoveMemberOutcome =
  | {
      readonly status: 'removed'
      readonly removedUserId: string
      readonly subscriptionId: string
    }
  | { readonly status: 'not_owner' }
  | { readonly status: 'cannot_remove_owner' }
  | { readonly status: 'not_found' }

export type LeavePlanOutcome =
  | {
      readonly status: 'left'
      readonly ownerUserId: string
      readonly subscriptionId: string
    }
  | { readonly status: 'cannot_leave_as_owner' }
  | { readonly status: 'not_found' }
