import type {
  AddonPreviewData,
  AddAddonGatewayResult,
  BillingInvoiceItem,
  BillingPortalFlow,
  GatewayBillingInterval,
  RemoteSubscriptionSnapshot,
} from '../../shared/billing/payment-gateway'

export interface CheckoutAccountContext {
  readonly subscriptionId: string
  readonly ownerAccountId: string
  readonly isOwner: boolean
  readonly currentPlanKey: string
  readonly stripeCustomerId: string | null
  readonly stripeSubscriptionId: string | null
}

export interface ActivePlanPriceLookup {
  readonly planId: string
  readonly planKey: string
  readonly stripePriceId: string
}

export interface AddonCheckoutContext {
  readonly subscriptionId: string
  readonly isOwner: boolean
  readonly hasStorageAddonsFeature: boolean
  readonly billingInterval: GatewayBillingInterval | null
  readonly stripeCustomerId: string | null
  readonly stripeSubscriptionId: string | null
  readonly addon: {
    readonly id: string
    readonly stripePriceId: string | null
  } | null
  readonly existingSubscriptionAddon: {
    readonly id: string
    readonly quantity: number
    readonly stripeSubscriptionItemId: string | null
  } | null
}

export interface ManageSubscriptionAddonContext {
  readonly subscriptionId: string
  readonly isOwner: boolean
  readonly stripeSubscriptionId: string | null
  readonly subscriptionAddon: {
    readonly id: string
    readonly stripeSubscriptionItemId: string | null
    readonly cancelAtPeriodEnd: boolean
  } | null
}

export type SubscriptionLifecycleNotificationType =
  'subscription_started' | 'subscription_cancel_scheduled' | 'subscription_ended'

export interface SyncSubscriptionOutcome {
  readonly duplicate: boolean
  readonly subscriptionId: string | null
  readonly ownerUserId: string | null
  readonly notificationType: SubscriptionLifecycleNotificationType | null
}

export interface PaymentFailedOutcome {
  readonly duplicate: boolean
  readonly subscriptionId: string | null
  readonly ownerUserId: string | null
}

export interface CheckoutResult {
  readonly url: string
}

export interface PortalResult {
  readonly url: string
}

export interface InvoicesPageResult {
  readonly items: readonly BillingInvoiceItem[]
  readonly nextCursor: string | null
}
export type AddonPreviewResult = AddonPreviewData
export type AddAddonResult = AddAddonGatewayResult

export interface CreateCheckoutInput {
  readonly planKey: string
  readonly interval: GatewayBillingInterval
}

export interface CreatePortalInput {
  readonly flow?: BillingPortalFlow
}

export interface PreviewAddonInput {
  readonly addonId: string
  readonly quantity: number
}

export interface ApplyAddonInput {
  readonly addonId: string
  readonly quantity: number
  readonly previewProrationDate: number
}

export interface SyncSubscriptionParams {
  readonly eventId: string
  readonly snapshot: RemoteSubscriptionSnapshot
  readonly fallbackAccountId?: string | null
}
