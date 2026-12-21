import type { PaymentGateway } from '../../shared/billing/payment-gateway'
import { AppError } from '../../shared/errors/app-error'
import { logger, serializeError } from '../../shared/logger/logger'
import {
  NOOP_NOTIFICATIONS_PUBLISHER,
  type NotificationsPublisher,
} from '../../shared/notifications/notifications-publisher'
import type { BillingRepository } from './billing.repository'
import type {
  AddAddonResult,
  AddonPreviewResult,
  ApplyAddonInput,
  CheckoutResult,
  CreateCheckoutInput,
  CreatePortalInput,
  InvoicesPageResult,
  PortalResult,
  PreviewAddonInput,
} from './billing.types'

const MEMBERSHIP_PATH = '/cuenta/membresia'

export class BillingService {
  constructor(
    private readonly repository: BillingRepository,
    private readonly gateway: PaymentGateway,
    private readonly appUrl: string,
    private readonly notifications: NotificationsPublisher = NOOP_NOTIFICATIONS_PUBLISHER,
  ) {}

  private assertConfigured() {
    if (!this.gateway.isConfigured()) {
      throw new AppError('BILLING_UNAVAILABLE')
    }
  }

  async createCheckout(
    accountId: string,
    customerEmail: string | null,
    input: CreateCheckoutInput,
  ): Promise<CheckoutResult> {
    this.assertConfigured()

    const context = await this.repository.getCheckoutAccountContext(accountId)
    if (context === null) {
      throw new AppError('NOT_FOUND', { resource: 'membership' })
    }
    if (!context.isOwner) {
      throw new AppError('NOT_SUBSCRIPTION_OWNER')
    }
    if (context.currentPlanKey !== 'free' || context.stripeSubscriptionId !== null) {
      throw new AppError('HAS_PAID_PLAN')
    }

    const price = await this.repository.findActivePlanPrice(input.planKey, input.interval)
    if (price === null) {
      throw new AppError('NOT_FOUND', { resource: 'plan' })
    }

    const session = await this.gateway.createCheckoutSession({
      customerId: context.stripeCustomerId,
      customerEmail,
      accountId,
      stripePriceId: price.stripePriceId,
      successUrl: `${this.appUrl}${MEMBERSHIP_PATH}?pago=listo`,
      cancelUrl: `${this.appUrl}${MEMBERSHIP_PATH}?pago=cancelado`,
    })

    if (context.stripeCustomerId === null && session.customerId !== null) {
      await this.repository.saveStripeCustomerId(context.subscriptionId, session.customerId)
    }

    return { url: session.url }
  }

  async createPortal(accountId: string, input: CreatePortalInput): Promise<PortalResult> {
    this.assertConfigured()

    const context = await this.repository.getCheckoutAccountContext(accountId)
    if (context === null) {
      throw new AppError('NOT_FOUND', { resource: 'membership' })
    }
    if (!context.isOwner) {
      throw new AppError('NOT_SUBSCRIPTION_OWNER')
    }
    if (context.stripeCustomerId === null) {
      throw new AppError('BILLING_UNAVAILABLE')
    }

    return await this.gateway.createPortalSession({
      customerId: context.stripeCustomerId,
      subscriptionId: context.stripeSubscriptionId,
      returnUrl: `${this.appUrl}${MEMBERSHIP_PATH}`,
      ...(input.flow !== undefined ? { flow: input.flow } : {}),
    })
  }

  async listInvoices(
    accountId: string,
    limit: number,
    cursor?: string,
  ): Promise<InvoicesPageResult> {
    this.assertConfigured()

    const context = await this.repository.getCheckoutAccountContext(accountId)
    if (context === null) {
      throw new AppError('NOT_FOUND', { resource: 'membership' })
    }
    if (!context.isOwner) {
      throw new AppError('NOT_SUBSCRIPTION_OWNER')
    }
    if (context.stripeCustomerId === null) {
      return { items: [], nextCursor: null }
    }

    return await this.gateway.listInvoices(context.stripeCustomerId, limit, cursor)
  }

  async previewAddon(accountId: string, input: PreviewAddonInput): Promise<AddonPreviewResult> {
    this.assertConfigured()

    const context = await this.repository.getAddonCheckoutContext(accountId, input.addonId)
    if (context === null) {
      throw new AppError('NOT_FOUND', { resource: 'membership' })
    }
    if (!context.isOwner) {
      throw new AppError('NOT_SUBSCRIPTION_OWNER')
    }
    if (!context.hasStorageAddonsFeature) {
      throw new AppError('FEATURE_NOT_IN_PLAN', { feature: 'storage_addons' })
    }
    if (context.stripeCustomerId === null || context.stripeSubscriptionId === null) {
      throw new AppError('BILLING_UNAVAILABLE')
    }
    if (context.addon?.stripePriceId === null || context.addon === null) {
      throw new AppError('NOT_FOUND', { resource: 'addon' })
    }

    const nextQuantity = (context.existingSubscriptionAddon?.quantity ?? 0) + input.quantity
    return await this.gateway.previewAddonChange({
      stripeCustomerId: context.stripeCustomerId,
      stripeSubscriptionId: context.stripeSubscriptionId,
      existingItemId: context.existingSubscriptionAddon?.stripeSubscriptionItemId ?? null,
      stripePriceId: context.addon.stripePriceId,
      nextQuantity,
    })
  }

  async applyAddon(accountId: string, input: ApplyAddonInput): Promise<AddAddonResult> {
    this.assertConfigured()

    const context = await this.repository.getAddonCheckoutContext(accountId, input.addonId)
    if (context === null) {
      throw new AppError('NOT_FOUND', { resource: 'membership' })
    }
    if (!context.isOwner) {
      throw new AppError('NOT_SUBSCRIPTION_OWNER')
    }
    if (!context.hasStorageAddonsFeature) {
      throw new AppError('FEATURE_NOT_IN_PLAN', { feature: 'storage_addons' })
    }
    if (context.stripeCustomerId === null || context.stripeSubscriptionId === null) {
      throw new AppError('BILLING_UNAVAILABLE')
    }
    if (context.addon?.stripePriceId === null || context.addon === null) {
      throw new AppError('NOT_FOUND', { resource: 'addon' })
    }

    const nextQuantity = (context.existingSubscriptionAddon?.quantity ?? 0) + input.quantity
    return await this.gateway.applyAddonChange({
      stripeSubscriptionId: context.stripeSubscriptionId,
      existingItemId: context.existingSubscriptionAddon?.stripeSubscriptionItemId ?? null,
      stripePriceId: context.addon.stripePriceId,
      nextQuantity,
      prorationDate: input.previewProrationDate,
    })
  }

  async scheduleAddonRemoval(accountId: string, subscriptionAddonId: string): Promise<void> {
    this.assertConfigured()

    const context = await this.repository.getManageSubscriptionAddonContext(
      accountId,
      subscriptionAddonId,
    )
    if (context === null) {
      throw new AppError('NOT_FOUND', { resource: 'membership' })
    }
    if (!context.isOwner) {
      throw new AppError('NOT_SUBSCRIPTION_OWNER')
    }
    if (context.stripeSubscriptionId === null) {
      throw new AppError('BILLING_UNAVAILABLE')
    }
    const stripeItemId = context.subscriptionAddon?.stripeSubscriptionItemId ?? null
    if (stripeItemId === null) {
      throw new AppError('NOT_FOUND', { resource: 'addon' })
    }

    await this.gateway.scheduleAddonRemoval(context.stripeSubscriptionId, stripeItemId)
    await this.repository.setSubscriptionAddonCancelAtPeriodEnd(subscriptionAddonId, true)
  }

  async keepAddon(accountId: string, subscriptionAddonId: string): Promise<void> {
    this.assertConfigured()

    const context = await this.repository.getManageSubscriptionAddonContext(
      accountId,
      subscriptionAddonId,
    )
    if (context === null) {
      throw new AppError('NOT_FOUND', { resource: 'membership' })
    }
    if (!context.isOwner) {
      throw new AppError('NOT_SUBSCRIPTION_OWNER')
    }
    if (context.stripeSubscriptionId === null) {
      throw new AppError('BILLING_UNAVAILABLE')
    }
    if (context.subscriptionAddon === null) {
      throw new AppError('NOT_FOUND', { resource: 'addon' })
    }

    await this.gateway.releaseAddonRemoval(context.stripeSubscriptionId)
    await this.repository.setSubscriptionAddonCancelAtPeriodEnd(subscriptionAddonId, false)
  }

  private async publishSyncNotification(outcome: {
    readonly duplicate: boolean
    readonly subscriptionId: string | null
    readonly ownerUserId: string | null
    readonly notificationType:
      'subscription_started' | 'subscription_cancel_scheduled' | 'subscription_ended' | null
  }): Promise<void> {
    if (
      outcome.duplicate ||
      outcome.notificationType === null ||
      outcome.ownerUserId === null ||
      outcome.subscriptionId === null
    ) {
      return
    }
    try {
      await this.notifications.publish({
        type: outcome.notificationType,
        userId: outcome.ownerUserId,
        subscriptionId: outcome.subscriptionId,
      })
    } catch (error) {
      logger.warn('Failed to publish subscription lifecycle notification', {
        type: outcome.notificationType,
        subscriptionId: outcome.subscriptionId,
        error: serializeError(error),
      })
    }
  }

  async handleWebhook(rawBody: Buffer, signature: string | undefined): Promise<void> {
    this.assertConfigured()
    if (signature === undefined || signature.length === 0) {
      throw new AppError('VALIDATION_ERROR', {
        fields: [{ field: 'stripe-signature', message: 'Missing webhook signature' }],
      })
    }

    const event = this.gateway.verifyWebhookEvent(rawBody, signature)

    switch (event.type) {
      case 'ignored': {
        await this.repository.recordIgnoredEvent(event.id)
        return
      }
      case 'checkout.session.completed': {
        if (event.subscriptionId === null) {
          await this.repository.recordIgnoredEvent(event.id)
          return
        }
        const snapshot = await this.gateway.retrieveSubscription(event.subscriptionId)
        const outcome = await this.repository.syncSubscriptionFromWebhook({
          eventId: event.id,
          snapshot,
          fallbackAccountId: event.accountId,
        })
        await this.publishSyncNotification(outcome)
        return
      }
      case 'customer.subscription.created':
      case 'customer.subscription.updated':
      case 'customer.subscription.deleted': {
        const snapshot = await this.gateway.retrieveSubscription(event.subscriptionId)
        const outcome = await this.repository.syncSubscriptionFromWebhook({
          eventId: event.id,
          snapshot,
        })
        await this.publishSyncNotification(outcome)
        return
      }
      case 'invoice.paid': {
        if (event.subscriptionId === null) {
          await this.repository.recordIgnoredEvent(event.id)
          return
        }
        const snapshot = await this.gateway.retrieveSubscription(event.subscriptionId)
        const outcome = await this.repository.syncSubscriptionFromWebhook({
          eventId: event.id,
          snapshot,
        })
        await this.publishSyncNotification(outcome)
        return
      }
      case 'invoice.payment_failed': {
        const outcome = await this.repository.recordPaymentFailureFromWebhook({
          eventId: event.id,
          invoiceId: event.invoiceId,
          stripeSubscriptionId: event.subscriptionId,
        })
        if (!outcome.duplicate && outcome.ownerUserId !== null && outcome.subscriptionId !== null) {
          try {
            await this.notifications.publish({
              type: 'subscription_payment_failed',
              userId: outcome.ownerUserId,
              subscriptionId: outcome.subscriptionId,
            })
          } catch (error) {
            logger.warn('Failed to publish subscription payment failed notification', {
              subscriptionId: outcome.subscriptionId,
              error: serializeError(error),
            })
          }
        }
        return
      }
    }
  }
}
