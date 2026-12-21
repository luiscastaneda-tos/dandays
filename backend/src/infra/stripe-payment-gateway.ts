import Stripe from 'stripe'
import type {
  AddAddonGatewayResult,
  AddonPreviewData,
  ApplyAddonParams,
  BillingInvoiceItem,
  BillingLineItem,
  BillingPaymentMethod,
  BillingSummaryData,
  CreateCheckoutSessionParams,
  CreatePortalSessionParams,
  GatewayBillingInterval,
  ParsedWebhookEvent,
  PaymentGateway,
  PreviewAddonParams,
  RemoteSubscriptionItem,
  RemoteSubscriptionSnapshot,
} from '../shared/billing/payment-gateway'
import { AppError } from '../shared/errors/app-error'
import { logger, serializeError } from '../shared/logger/logger'

function toInterval(value: string | null | undefined): GatewayBillingInterval | null {
  if (value === 'month' || value === 'year') {
    return value
  }
  return null
}

function fromUnixSeconds(seconds: number | null | undefined): Date | null {
  if (seconds === null || seconds === undefined || seconds <= 0) {
    return null
  }
  return new Date(seconds * 1000)
}

function extractCardPaymentMethod(
  method: string | Stripe.PaymentMethod | null | undefined,
): BillingPaymentMethod | null {
  if (method === null || method === undefined || typeof method === 'string') {
    return null
  }
  if (method.type !== 'card' || method.card === undefined) {
    return null
  }
  return {
    brand: method.card.brand,
    last4: method.card.last4,
    expMonth: method.card.exp_month,
    expYear: method.card.exp_year,
  }
}

function extractInvoiceSubscriptionId(invoice: Stripe.Invoice): string | null {
  const raw = invoice.parent?.subscription_details?.subscription
  if (raw === undefined) {
    return null
  }
  return typeof raw === 'string' ? raw : raw.id
}

function extractCustomerId(
  customer: string | Stripe.Customer | Stripe.DeletedCustomer | null | undefined,
): string | null {
  if (customer === null || customer === undefined) {
    return null
  }
  return typeof customer === 'string' ? customer : customer.id
}

function mapStripeSubscriptionStatus(status: string): RemoteSubscriptionSnapshot['status'] {
  switch (status) {
    case 'active':
    case 'past_due':
    case 'canceled':
    case 'incomplete':
    case 'incomplete_expired':
    case 'trialing':
    case 'unpaid':
    case 'paused':
      return status
    default:
      return 'canceled'
  }
}

function mapInvoiceStatus(status: Stripe.Invoice.Status | null): 'paid' | 'open' | 'failed' {
  if (status === 'paid') {
    return 'paid'
  }
  if (status === 'uncollectible' || status === 'void') {
    return 'failed'
  }
  return 'open'
}

function describeSubscriptionItem(item: Stripe.SubscriptionItem): string {
  const product = item.price.product
  if (typeof product !== 'string' && !('deleted' in product) && product.name.length > 0) {
    return item.quantity !== undefined && item.quantity > 1
      ? `${product.name} × ${String(item.quantity)}`
      : product.name
  }
  if (item.price.nickname !== null && item.price.nickname.length > 0) {
    return item.price.nickname
  }
  return 'Plan Dandays'
}

function isStripeCardOrPaymentError(error: unknown): boolean {
  if (!(error instanceof Stripe.errors.StripeError)) {
    return false
  }
  return (
    error.type === 'StripeCardError' ||
    error.code === 'card_declined' ||
    error.code === 'payment_intent_authentication_failure' ||
    error.code === 'invoice_payment_intent_requires_action'
  )
}

export class StripePaymentGateway implements PaymentGateway {
  private readonly client: Stripe

  constructor(
    secretKey: string,
    private readonly webhookSecret?: string,
  ) {
    this.client = new Stripe(secretKey)
  }

  isConfigured(): boolean {
    return true
  }

  async createCheckoutSession(
    params: CreateCheckoutSessionParams,
  ): Promise<{ readonly url: string; readonly customerId: string | null }> {
    const customerId =
      params.customerId ??
      (
        await this.client.customers.create({
          ...(params.customerEmail !== null ? { email: params.customerEmail } : {}),
          metadata: { accountId: params.accountId },
        })
      ).id

    const session = await this.client.checkout.sessions.create({
      mode: 'subscription',
      customer: customerId,
      line_items: [{ price: params.stripePriceId, quantity: 1 }],
      success_url: params.successUrl,
      cancel_url: params.cancelUrl,
      metadata: { accountId: params.accountId },
      subscription_data: {
        metadata: { accountId: params.accountId },
      },
      allow_promotion_codes: false,
    })

    if (session.url === null) {
      throw new AppError('BILLING_UNAVAILABLE')
    }

    return { url: session.url, customerId }
  }

  async createPortalSession(params: CreatePortalSessionParams): Promise<{ readonly url: string }> {
    let flowData: Stripe.BillingPortal.SessionCreateParams.FlowData | undefined

    if (params.flow === 'payment_method') {
      flowData = {
        type: 'payment_method_update',
        after_completion: {
          type: 'redirect',
          redirect: { return_url: params.returnUrl },
        },
      }
    } else if (params.flow === 'update_plan' && params.subscriptionId !== null) {
      flowData = {
        type: 'subscription_update',
        subscription_update: { subscription: params.subscriptionId },
        after_completion: {
          type: 'redirect',
          redirect: { return_url: params.returnUrl },
        },
      }
    } else if (params.flow === 'cancel' && params.subscriptionId !== null) {
      flowData = {
        type: 'subscription_cancel',
        subscription_cancel: { subscription: params.subscriptionId },
        after_completion: {
          type: 'redirect',
          redirect: { return_url: params.returnUrl },
        },
      }
    }

    const session = await this.client.billingPortal.sessions.create({
      customer: params.customerId,
      return_url: params.returnUrl,
      ...(flowData !== undefined ? { flow_data: flowData } : {}),
    })

    return { url: session.url }
  }

  async getSubscriptionBillingSummary(
    stripeSubscriptionId: string,
    stripeCustomerId: string | null,
  ): Promise<BillingSummaryData | null> {
    try {
      const subscription = await this.client.subscriptions.retrieve(stripeSubscriptionId, {
        expand: ['default_payment_method', 'items.data.price.product'],
      })

      let paymentMethod = extractCardPaymentMethod(subscription.default_payment_method)
      const resolvedCustomerId = stripeCustomerId ?? extractCustomerId(subscription.customer)
      if (paymentMethod === null && resolvedCustomerId !== null) {
        const customer = await this.client.customers.retrieve(resolvedCustomerId, {
          expand: ['invoice_settings.default_payment_method'],
        })
        if (!('deleted' in customer)) {
          paymentMethod = extractCardPaymentMethod(customer.invoice_settings.default_payment_method)
        }
      }

      const lines: BillingLineItem[] = subscription.items.data.map((item) => ({
        label: describeSubscriptionItem(item),
        amountCents: (item.price.unit_amount ?? 0) * (item.quantity ?? 1),
      }))
      const amountCents = lines.reduce((sum, line) => sum + line.amountCents, 0)
      const firstItem = subscription.items.data[0]
      const periodEnd = fromUnixSeconds(firstItem?.current_period_end)

      return {
        amountCents,
        currency: subscription.currency.toLowerCase(),
        nextChargeAt: periodEnd !== null ? periodEnd.toISOString() : null,
        lines,
        paymentMethod,
      }
    } catch (error) {
      logger.warn('Failed to fetch Stripe subscription billing summary', {
        stripeSubscriptionId,
        error: serializeError(error),
      })
      return null
    }
  }

  async listInvoices(
    stripeCustomerId: string,
    limit: number,
    cursor?: string,
  ): Promise<{
    readonly items: readonly BillingInvoiceItem[]
    readonly nextCursor: string | null
  }> {
    const response = await this.client.invoices.list({
      customer: stripeCustomerId,
      limit,
      ...(cursor !== undefined ? { starting_after: cursor } : {}),
    })

    const items: BillingInvoiceItem[] = response.data.map((invoice) => {
      const firstLine = invoice.lines.data[0]
      const description =
        firstLine?.description ??
        (invoice.number !== null ? `Factura ${invoice.number}` : 'Suscripción Dandays')
      const amountCents = invoice.status === 'paid' ? invoice.amount_paid : invoice.amount_due
      return {
        id: invoice.id,
        createdAt: new Date(invoice.created * 1000).toISOString(),
        description,
        amountCents,
        currency: invoice.currency.toLowerCase(),
        status: mapInvoiceStatus(invoice.status),
        hostedInvoiceUrl: invoice.hosted_invoice_url ?? null,
        pdfUrl: invoice.invoice_pdf ?? null,
      }
    })

    const lastId = response.has_more ? (response.data.at(-1)?.id ?? null) : null
    return { items, nextCursor: lastId }
  }

  async previewAddonChange(params: PreviewAddonParams): Promise<AddonPreviewData> {
    const prorationDate = Math.floor(Date.now() / 1000)

    const subscriptionItems: Stripe.InvoiceCreatePreviewParams.SubscriptionDetails.Item[] =
      params.existingItemId !== null
        ? [{ id: params.existingItemId, quantity: params.nextQuantity }]
        : [{ price: params.stripePriceId, quantity: params.nextQuantity }]

    const preview = await this.client.invoices.createPreview({
      customer: params.stripeCustomerId,
      subscription: params.stripeSubscriptionId,
      subscription_details: {
        items: subscriptionItems,
        proration_behavior: 'always_invoice',
        proration_date: prorationDate,
      },
    })

    const subscription = await this.client.subscriptions.retrieve(params.stripeSubscriptionId, {
      expand: ['items.data.price.product'],
    })

    const periodEnd = fromUnixSeconds(subscription.items.data[0]?.current_period_end)
    const nextLines: BillingLineItem[] = subscription.items.data.map((item) => {
      const quantity =
        params.existingItemId !== null && item.id === params.existingItemId
          ? params.nextQuantity
          : (item.quantity ?? 1)
      return {
        label: describeSubscriptionItem({ ...item, quantity }),
        amountCents: (item.price.unit_amount ?? 0) * quantity,
      }
    })

    if (params.existingItemId === null) {
      const price = await this.client.prices.retrieve(params.stripePriceId, {
        expand: ['product'],
      })
      const product = price.product
      const label =
        typeof product !== 'string' && !('deleted' in product) && product.name.length > 0
          ? product.name
          : (price.nickname ?? 'Espacio extra')
      nextLines.push({
        label: params.nextQuantity > 1 ? `${label} × ${String(params.nextQuantity)}` : label,
        amountCents: (price.unit_amount ?? 0) * params.nextQuantity,
      })
    }

    const nextTotalCents = nextLines.reduce((sum, line) => sum + line.amountCents, 0)

    return {
      prorationDate,
      dueTodayCents: Math.max(0, preview.amount_due),
      nextChargeAt: periodEnd !== null ? periodEnd.toISOString() : null,
      nextTotalCents,
      currency: preview.currency.toLowerCase(),
      lines: nextLines,
    }
  }

  async applyAddonChange(params: ApplyAddonParams): Promise<AddAddonGatewayResult> {
    const items: Stripe.SubscriptionUpdateParams.Item[] =
      params.existingItemId !== null
        ? [{ id: params.existingItemId, quantity: params.nextQuantity }]
        : [{ price: params.stripePriceId, quantity: params.nextQuantity }]

    try {
      const updated = await this.client.subscriptions.update(params.stripeSubscriptionId, {
        items,
        proration_behavior: 'always_invoice',
        proration_date: params.prorationDate,
        payment_behavior: 'pending_if_incomplete',
        expand: ['latest_invoice'],
      })

      const latestInvoice =
        updated.latest_invoice !== null && typeof updated.latest_invoice !== 'string'
          ? updated.latest_invoice
          : null

      if (
        latestInvoice !== null &&
        latestInvoice.status === 'open' &&
        latestInvoice.hosted_invoice_url !== null &&
        latestInvoice.hosted_invoice_url !== undefined
      ) {
        return {
          status: 'requires_action',
          url: latestInvoice.hosted_invoice_url,
        }
      }

      if (latestInvoice !== null && latestInvoice.status !== 'paid') {
        throw new AppError('PAYMENT_FAILED')
      }

      return { status: 'added' }
    } catch (error) {
      if (error instanceof AppError) {
        throw error
      }
      if (isStripeCardOrPaymentError(error)) {
        throw new AppError('PAYMENT_FAILED')
      }
      throw error
    }
  }

  async scheduleAddonRemoval(
    stripeSubscriptionId: string,
    stripeSubscriptionItemId: string,
  ): Promise<void> {
    const subscription = await this.client.subscriptions.retrieve(stripeSubscriptionId)
    const targetItem = subscription.items.data.find((item) => item.id === stripeSubscriptionItemId)
    if (targetItem === undefined) {
      throw new AppError('NOT_FOUND', { resource: 'addon' })
    }

    const existingScheduleId =
      subscription.schedule === null
        ? null
        : typeof subscription.schedule === 'string'
          ? subscription.schedule
          : subscription.schedule.id

    const schedule =
      existingScheduleId !== null
        ? await this.client.subscriptionSchedules.retrieve(existingScheduleId)
        : await this.client.subscriptionSchedules.create({
            from_subscription: stripeSubscriptionId,
          })

    const currentItems = subscription.items.data.map((item) => ({
      price: item.price.id,
      quantity: item.quantity ?? 1,
    }))

    const baseNextItems =
      schedule.phases.length > 1
        ? (schedule.phases.at(-1)?.items ?? []).map((phaseItem) => ({
            price: typeof phaseItem.price === 'string' ? phaseItem.price : phaseItem.price.id,
            quantity: phaseItem.quantity ?? 1,
          }))
        : currentItems

    const nextPhaseItems = baseNextItems.filter((item) => item.price !== targetItem.price.id)

    const firstItem = subscription.items.data[0]
    if (firstItem === undefined || nextPhaseItems.length === 0) {
      throw new AppError('NOT_FOUND', { resource: 'addon' })
    }

    await this.client.subscriptionSchedules.update(schedule.id, {
      end_behavior: 'release',
      phases: [
        {
          items: currentItems,
          start_date: firstItem.current_period_start,
          end_date: firstItem.current_period_end,
          proration_behavior: 'none',
        },
        {
          items: nextPhaseItems,
          start_date: firstItem.current_period_end,
          proration_behavior: 'none',
        },
      ],
    })
  }

  async releaseAddonRemoval(stripeSubscriptionId: string): Promise<void> {
    const subscription = await this.client.subscriptions.retrieve(stripeSubscriptionId)
    const scheduleId =
      subscription.schedule === null
        ? null
        : typeof subscription.schedule === 'string'
          ? subscription.schedule
          : subscription.schedule.id

    if (scheduleId !== null) {
      await this.client.subscriptionSchedules.release(scheduleId)
    }
  }

  async retrieveSubscription(stripeSubscriptionId: string): Promise<RemoteSubscriptionSnapshot> {
    const subscription = await this.client.subscriptions.retrieve(stripeSubscriptionId, {
      expand: ['schedule'],
    })

    const nextPhasePriceIds = new Set<string>()
    let hasNextPhase = false
    if (
      subscription.schedule !== null &&
      typeof subscription.schedule !== 'string' &&
      subscription.schedule.phases.length > 1
    ) {
      const lastPhase = subscription.schedule.phases.at(-1)
      if (lastPhase !== undefined) {
        hasNextPhase = true
        for (const phaseItem of lastPhase.items) {
          const priceId = typeof phaseItem.price === 'string' ? phaseItem.price : phaseItem.price.id
          nextPhasePriceIds.add(priceId)
        }
      }
    }

    const items: RemoteSubscriptionItem[] = subscription.items.data.map((item) => ({
      itemId: item.id,
      priceId: item.price.id,
      quantity: item.quantity ?? 1,
      interval: toInterval(item.price.recurring?.interval),
      currentPeriodStart: fromUnixSeconds(item.current_period_start),
      currentPeriodEnd: fromUnixSeconds(item.current_period_end),
      cancelAtPeriodEnd: hasNextPhase && !nextPhasePriceIds.has(item.price.id),
    }))

    const firstItem = items[0]
    const stripeCustomerId = extractCustomerId(subscription.customer)
    if (stripeCustomerId === null) {
      throw new AppError('BILLING_UNAVAILABLE')
    }

    return {
      stripeSubscriptionId: subscription.id,
      stripeCustomerId,
      status: mapStripeSubscriptionStatus(subscription.status),
      interval: firstItem?.interval ?? null,
      currentPeriodStart: firstItem?.currentPeriodStart ?? null,
      currentPeriodEnd: firstItem?.currentPeriodEnd ?? null,
      cancelAtPeriodEnd: subscription.cancel_at_period_end || subscription.cancel_at !== null,
      metadataAccountId: subscription.metadata.accountId ?? null,
      items,
    }
  }

  verifyWebhookEvent(rawBody: Buffer, signature: string): ParsedWebhookEvent {
    if (this.webhookSecret === undefined) {
      throw new AppError('BILLING_UNAVAILABLE')
    }

    let event: Stripe.Event
    try {
      event = this.client.webhooks.constructEvent(rawBody, signature, this.webhookSecret)
    } catch {
      throw new AppError('VALIDATION_ERROR', {
        fields: [{ field: 'stripe-signature', message: 'Invalid webhook signature' }],
      })
    }

    if (event.type === 'checkout.session.completed') {
      const session = event.data.object
      const subscriptionId =
        session.subscription === null
          ? null
          : typeof session.subscription === 'string'
            ? session.subscription
            : session.subscription.id
      return {
        id: event.id,
        type: 'checkout.session.completed',
        customerId: extractCustomerId(session.customer),
        subscriptionId,
        accountId: session.metadata?.accountId ?? null,
      }
    }

    if (
      event.type === 'customer.subscription.created' ||
      event.type === 'customer.subscription.updated' ||
      event.type === 'customer.subscription.deleted'
    ) {
      const subscription = event.data.object
      return {
        id: event.id,
        type: event.type,
        subscriptionId: subscription.id,
        customerId: extractCustomerId(subscription.customer),
      }
    }

    if (event.type === 'invoice.paid' || event.type === 'invoice.payment_failed') {
      const invoice = event.data.object
      return {
        id: event.id,
        type: event.type,
        invoiceId: invoice.id,
        subscriptionId: extractInvoiceSubscriptionId(invoice),
        customerId: extractCustomerId(invoice.customer),
      }
    }

    return { id: event.id, type: 'ignored' }
  }
}
