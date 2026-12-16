import type { GatewayBillingInterval } from '../../shared/billing/payment-gateway'
import type {
  ActivePlanPriceLookup,
  AddonCheckoutContext,
  CheckoutAccountContext,
  ManageSubscriptionAddonContext,
  PaymentFailedOutcome,
  SyncSubscriptionOutcome,
  SyncSubscriptionParams,
} from './billing.types'

export interface BillingRepository {
  getCheckoutAccountContext(accountId: string): Promise<CheckoutAccountContext | null>
  findActivePlanPrice(
    planKey: string,
    interval: GatewayBillingInterval,
  ): Promise<ActivePlanPriceLookup | null>
  saveStripeCustomerId(subscriptionId: string, stripeCustomerId: string): Promise<void>
  getAddonCheckoutContext(accountId: string, addonId: string): Promise<AddonCheckoutContext | null>
  getManageSubscriptionAddonContext(
    accountId: string,
    subscriptionAddonId: string,
  ): Promise<ManageSubscriptionAddonContext | null>
  setSubscriptionAddonCancelAtPeriodEnd(
    subscriptionAddonId: string,
    cancelAtPeriodEnd: boolean,
  ): Promise<void>
  syncSubscriptionFromWebhook(params: SyncSubscriptionParams): Promise<SyncSubscriptionOutcome>
  recordPaymentFailureFromWebhook(params: {
    readonly eventId: string
    readonly invoiceId: string
    readonly stripeSubscriptionId: string | null
  }): Promise<PaymentFailedOutcome>
  recordIgnoredEvent(eventId: string): Promise<boolean>
}
