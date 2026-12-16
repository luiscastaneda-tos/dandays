import { AppError } from '../errors/app-error'

export type GatewayBillingInterval = 'month' | 'year'
export type BillingPortalFlow = 'payment_method' | 'update_plan' | 'cancel'

export interface BillingLineItem {
  readonly label: string
  readonly amountCents: number
}

export interface BillingPaymentMethod {
  readonly brand: string
  readonly last4: string
  readonly expMonth: number
  readonly expYear: number
}

export interface BillingSummaryData {
  readonly amountCents: number
  readonly currency: string
  readonly nextChargeAt: string | null
  readonly lines: readonly BillingLineItem[]
  readonly paymentMethod: BillingPaymentMethod | null
}

export interface BillingInvoiceItem {
  readonly id: string
  readonly createdAt: string
  readonly description: string
  readonly amountCents: number
  readonly currency: string
  readonly status: 'paid' | 'open' | 'failed'
  readonly hostedInvoiceUrl: string | null
  readonly pdfUrl: string | null
}

export interface AddonPreviewData {
  readonly prorationDate: number
  readonly dueTodayCents: number
  readonly nextChargeAt: string | null
  readonly nextTotalCents: number
  readonly currency: string
  readonly lines: readonly BillingLineItem[]
}

export type AddAddonGatewayResult =
  { readonly status: 'added' } | { readonly status: 'requires_action'; readonly url: string }

export interface RemoteSubscriptionItem {
  readonly itemId: string
  readonly priceId: string
  readonly quantity: number
  readonly interval: GatewayBillingInterval | null
  readonly currentPeriodStart: Date | null
  readonly currentPeriodEnd: Date | null
  readonly cancelAtPeriodEnd: boolean
}

export interface RemoteSubscriptionSnapshot {
  readonly stripeSubscriptionId: string
  readonly stripeCustomerId: string
  readonly status:
    | 'active'
    | 'past_due'
    | 'canceled'
    | 'incomplete'
    | 'incomplete_expired'
    | 'trialing'
    | 'unpaid'
    | 'paused'
  readonly interval: GatewayBillingInterval | null
  readonly currentPeriodStart: Date | null
  readonly currentPeriodEnd: Date | null
  readonly cancelAtPeriodEnd: boolean
  readonly metadataAccountId: string | null
  readonly items: readonly RemoteSubscriptionItem[]
}

export type ParsedWebhookEvent =
  | {
      readonly id: string
      readonly type: 'checkout.session.completed'
      readonly customerId: string | null
      readonly subscriptionId: string | null
      readonly accountId: string | null
    }
  | {
      readonly id: string
      readonly type:
        | 'customer.subscription.created'
        | 'customer.subscription.updated'
        | 'customer.subscription.deleted'
      readonly subscriptionId: string
      readonly customerId: string | null
    }
  | {
      readonly id: string
      readonly type: 'invoice.paid' | 'invoice.payment_failed'
      readonly invoiceId: string
      readonly subscriptionId: string | null
      readonly customerId: string | null
    }
  | {
      readonly id: string
      readonly type: 'ignored'
    }

export interface CreateCheckoutSessionParams {
  readonly customerId: string | null
  readonly customerEmail: string | null
  readonly accountId: string
  readonly stripePriceId: string
  readonly successUrl: string
  readonly cancelUrl: string
}

export interface CreatePortalSessionParams {
  readonly customerId: string
  readonly subscriptionId: string | null
  readonly returnUrl: string
  readonly flow?: BillingPortalFlow
}

export interface PreviewAddonParams {
  readonly stripeCustomerId: string
  readonly stripeSubscriptionId: string
  readonly existingItemId: string | null
  readonly stripePriceId: string
  readonly nextQuantity: number
}

export interface ApplyAddonParams {
  readonly stripeSubscriptionId: string
  readonly existingItemId: string | null
  readonly stripePriceId: string
  readonly nextQuantity: number
  readonly prorationDate: number
}

export interface PaymentGateway {
  isConfigured(): boolean
  createCheckoutSession(
    params: CreateCheckoutSessionParams,
  ): Promise<{ readonly url: string; readonly customerId: string | null }>
  createPortalSession(params: CreatePortalSessionParams): Promise<{ readonly url: string }>
  getSubscriptionBillingSummary(
    stripeSubscriptionId: string,
    stripeCustomerId: string | null,
  ): Promise<BillingSummaryData | null>
  listInvoices(
    stripeCustomerId: string,
    limit: number,
    cursor?: string,
  ): Promise<{
    readonly items: readonly BillingInvoiceItem[]
    readonly nextCursor: string | null
  }>
  previewAddonChange(params: PreviewAddonParams): Promise<AddonPreviewData>
  applyAddonChange(params: ApplyAddonParams): Promise<AddAddonGatewayResult>
  scheduleAddonRemoval(
    stripeSubscriptionId: string,
    stripeSubscriptionItemId: string,
  ): Promise<void>
  releaseAddonRemoval(stripeSubscriptionId: string): Promise<void>
  retrieveSubscription(stripeSubscriptionId: string): Promise<RemoteSubscriptionSnapshot>
  verifyWebhookEvent(rawBody: Buffer, signature: string): ParsedWebhookEvent
}

export const UNCONFIGURED_PAYMENT_GATEWAY: PaymentGateway = {
  isConfigured: () => false,
  createCheckoutSession: () => Promise.reject(new AppError('BILLING_UNAVAILABLE')),
  createPortalSession: () => Promise.reject(new AppError('BILLING_UNAVAILABLE')),
  getSubscriptionBillingSummary: () => Promise.resolve(null),
  listInvoices: () => Promise.reject(new AppError('BILLING_UNAVAILABLE')),
  previewAddonChange: () => Promise.reject(new AppError('BILLING_UNAVAILABLE')),
  applyAddonChange: () => Promise.reject(new AppError('BILLING_UNAVAILABLE')),
  scheduleAddonRemoval: () => Promise.reject(new AppError('BILLING_UNAVAILABLE')),
  releaseAddonRemoval: () => Promise.reject(new AppError('BILLING_UNAVAILABLE')),
  retrieveSubscription: () => Promise.reject(new AppError('BILLING_UNAVAILABLE')),
  verifyWebhookEvent: () => {
    throw new AppError('BILLING_UNAVAILABLE')
  },
}
