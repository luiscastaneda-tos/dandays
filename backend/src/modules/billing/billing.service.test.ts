import { describe, expect, it, vi } from 'vitest'
import {
  UNCONFIGURED_PAYMENT_GATEWAY,
  type PaymentGateway,
  type RemoteSubscriptionSnapshot,
} from '../../shared/billing/payment-gateway'
import { AppError } from '../../shared/errors/app-error'
import type {
  NotificationEvent,
  NotificationsPublisher,
} from '../../shared/notifications/notifications-publisher'
import type { BillingRepository } from './billing.repository'
import { BillingService } from './billing.service'

const ACCOUNT_ID = '11111111-1111-4111-8111-111111111111'
const SUB_ID = '22222222-2222-4222-8222-222222222222'
const ADDON_ID = '33333333-3333-4333-8333-333333333333'
const SUB_ADDON_ID = '44444444-4444-4444-8444-444444444444'
const OWNER_USER_ID = '55555555-5555-4555-8555-555555555555'

function createRepoMock(): {
  [K in keyof BillingRepository]: ReturnType<typeof vi.fn<BillingRepository[K]>>
} {
  return {
    getCheckoutAccountContext: vi.fn(),
    findActivePlanPrice: vi.fn(),
    saveStripeCustomerId: vi.fn(),
    getAddonCheckoutContext: vi.fn(),
    getManageSubscriptionAddonContext: vi.fn(),
    setSubscriptionAddonCancelAtPeriodEnd: vi.fn(),
    syncSubscriptionFromWebhook: vi.fn(),
    recordPaymentFailureFromWebhook: vi.fn(),
    recordIgnoredEvent: vi.fn(),
  }
}

function createGatewayMock(): {
  [K in keyof PaymentGateway]: ReturnType<typeof vi.fn<PaymentGateway[K]>>
} {
  return {
    isConfigured: vi.fn(() => true),
    createCheckoutSession: vi.fn(),
    createPortalSession: vi.fn(),
    getSubscriptionBillingSummary: vi.fn(),
    listInvoices: vi.fn(),
    previewAddonChange: vi.fn(),
    applyAddonChange: vi.fn(),
    scheduleAddonRemoval: vi.fn(),
    releaseAddonRemoval: vi.fn(),
    retrieveSubscription: vi.fn(),
    verifyWebhookEvent: vi.fn(),
  }
}

const SAMPLE_SNAPSHOT: RemoteSubscriptionSnapshot = {
  stripeSubscriptionId: 'sub_123',
  stripeCustomerId: 'cus_123',
  status: 'active',
  interval: 'month',
  currentPeriodStart: new Date('2026-04-01T00:00:00.000Z'),
  currentPeriodEnd: new Date('2026-05-01T00:00:00.000Z'),
  cancelAtPeriodEnd: false,
  metadataAccountId: ACCOUNT_ID,
  items: [
    {
      itemId: 'si_1',
      priceId: 'price_personal_month',
      quantity: 1,
      interval: 'month',
      currentPeriodStart: new Date('2026-04-01T00:00:00.000Z'),
      currentPeriodEnd: new Date('2026-05-01T00:00:00.000Z'),
      cancelAtPeriodEnd: false,
    },
  ],
}

describe('BillingService', () => {
  it('throws BILLING_UNAVAILABLE when Stripe is not configured', async () => {
    const repo = createRepoMock()
    const service = new BillingService(repo, UNCONFIGURED_PAYMENT_GATEWAY, 'http://localhost:3000')

    await expect(
      service.createCheckout(ACCOUNT_ID, 'ana@correo.com', {
        planKey: 'personal',
        interval: 'month',
      }),
    ).rejects.toMatchObject({ code: 'BILLING_UNAVAILABLE' })

    await expect(service.handleWebhook(Buffer.from('{}'), 'sig')).rejects.toMatchObject({
      code: 'BILLING_UNAVAILABLE',
    })
  })

  it('creates Checkout session for Free owner, persists customerId, and rejects paid owners', async () => {
    const repo = createRepoMock()
    const gateway = createGatewayMock()
    const service = new BillingService(repo, gateway, 'http://localhost:3000')

    repo.getCheckoutAccountContext.mockResolvedValue({
      subscriptionId: SUB_ID,
      ownerAccountId: ACCOUNT_ID,
      isOwner: true,
      currentPlanKey: 'free',
      stripeCustomerId: null,
      stripeSubscriptionId: null,
    })
    repo.findActivePlanPrice.mockResolvedValue({
      planId: 'plan-1',
      planKey: 'personal',
      stripePriceId: 'price_personal_month',
    })
    gateway.createCheckoutSession.mockResolvedValue({
      url: 'https://checkout.stripe.com/session-1',
      customerId: 'cus_new',
    })

    const result = await service.createCheckout(ACCOUNT_ID, 'ana@correo.com', {
      planKey: 'personal',
      interval: 'month',
    })

    expect(result).toEqual({ url: 'https://checkout.stripe.com/session-1' })
    expect(repo.saveStripeCustomerId).toHaveBeenCalledWith(SUB_ID, 'cus_new')

    repo.getCheckoutAccountContext.mockResolvedValue({
      subscriptionId: SUB_ID,
      ownerAccountId: ACCOUNT_ID,
      isOwner: true,
      currentPlanKey: 'personal',
      stripeCustomerId: 'cus_new',
      stripeSubscriptionId: 'sub_123',
    })

    await expect(
      service.createCheckout(ACCOUNT_ID, 'ana@correo.com', {
        planKey: 'family',
        interval: 'month',
      }),
    ).rejects.toMatchObject({ code: 'HAS_PAID_PLAN' })
  })

  it('blocks addons on Free plan and passes previewProrationDate through to applyAddonChange', async () => {
    const repo = createRepoMock()
    const gateway = createGatewayMock()
    const service = new BillingService(repo, gateway, 'http://localhost:3000')

    repo.getAddonCheckoutContext.mockResolvedValue({
      subscriptionId: SUB_ID,
      isOwner: true,
      hasStorageAddonsFeature: false,
      billingInterval: null,
      stripeCustomerId: null,
      stripeSubscriptionId: null,
      addon: { id: ADDON_ID, stripePriceId: 'price_50gb_month' },
      existingSubscriptionAddon: null,
    })

    await expect(
      service.previewAddon(ACCOUNT_ID, { addonId: ADDON_ID, quantity: 1 }),
    ).rejects.toMatchObject({ code: 'FEATURE_NOT_IN_PLAN' })

    repo.getAddonCheckoutContext.mockResolvedValue({
      subscriptionId: SUB_ID,
      isOwner: true,
      hasStorageAddonsFeature: true,
      billingInterval: 'month',
      stripeCustomerId: 'cus_123',
      stripeSubscriptionId: 'sub_123',
      addon: { id: ADDON_ID, stripePriceId: 'price_50gb_month' },
      existingSubscriptionAddon: {
        id: SUB_ADDON_ID,
        quantity: 1,
        stripeSubscriptionItemId: 'si_addon_1',
      },
    })
    gateway.applyAddonChange.mockResolvedValue({
      status: 'requires_action',
      url: 'https://invoice.stripe.com/confirm',
    })

    const applied = await service.applyAddon(ACCOUNT_ID, {
      addonId: ADDON_ID,
      quantity: 1,
      previewProrationDate: 1765900000,
    })

    expect(applied).toEqual({
      status: 'requires_action',
      url: 'https://invoice.stripe.com/confirm',
    })
    expect(gateway.applyAddonChange).toHaveBeenCalledWith({
      stripeSubscriptionId: 'sub_123',
      existingItemId: 'si_addon_1',
      stripePriceId: 'price_50gb_month',
      nextQuantity: 2,
      prorationDate: 1765900000,
    })
  })

  it('schedules and cancels addon removal through the gateway and repository', async () => {
    const repo = createRepoMock()
    const gateway = createGatewayMock()
    const service = new BillingService(repo, gateway, 'http://localhost:3000')

    repo.getManageSubscriptionAddonContext.mockResolvedValue({
      subscriptionId: SUB_ID,
      isOwner: true,
      stripeSubscriptionId: 'sub_123',
      subscriptionAddon: {
        id: SUB_ADDON_ID,
        stripeSubscriptionItemId: 'si_addon_1',
        cancelAtPeriodEnd: false,
      },
    })

    await service.scheduleAddonRemoval(ACCOUNT_ID, SUB_ADDON_ID)
    expect(gateway.scheduleAddonRemoval).toHaveBeenCalledWith('sub_123', 'si_addon_1')
    expect(repo.setSubscriptionAddonCancelAtPeriodEnd).toHaveBeenCalledWith(SUB_ADDON_ID, true)

    await service.keepAddon(ACCOUNT_ID, SUB_ADDON_ID)
    expect(gateway.releaseAddonRemoval).toHaveBeenCalledWith('sub_123')
    expect(repo.setSubscriptionAddonCancelAtPeriodEnd).toHaveBeenCalledWith(SUB_ADDON_ID, false)
  })

  it('verifies webhook signature, syncs full subscription snapshot, and publishes payment failure once', async () => {
    const repo = createRepoMock()
    const gateway = createGatewayMock()
    const published: NotificationEvent[] = []
    const notifications: NotificationsPublisher = {
      publish: (event) => {
        published.push(event)
        return Promise.resolve()
      },
    }
    const service = new BillingService(repo, gateway, 'http://localhost:3000', notifications)

    await expect(service.handleWebhook(Buffer.from('{}'), undefined)).rejects.toBeInstanceOf(
      AppError,
    )

    gateway.verifyWebhookEvent.mockReturnValueOnce({
      id: 'evt_sub_1',
      type: 'customer.subscription.updated',
      subscriptionId: 'sub_123',
      customerId: 'cus_123',
    })
    gateway.retrieveSubscription.mockResolvedValueOnce(SAMPLE_SNAPSHOT)
    repo.syncSubscriptionFromWebhook.mockResolvedValueOnce({
      duplicate: false,
      subscriptionId: SUB_ID,
      ownerUserId: OWNER_USER_ID,
      notificationType: 'subscription_cancel_scheduled',
    })

    await service.handleWebhook(Buffer.from('payload'), 't=1,v1=ok')
    expect(gateway.retrieveSubscription).toHaveBeenCalledWith('sub_123')
    expect(repo.syncSubscriptionFromWebhook).toHaveBeenCalledWith({
      eventId: 'evt_sub_1',
      snapshot: SAMPLE_SNAPSHOT,
    })
    expect(published).toEqual([
      {
        type: 'subscription_cancel_scheduled',
        userId: OWNER_USER_ID,
        subscriptionId: SUB_ID,
      },
    ])

    gateway.verifyWebhookEvent.mockReturnValueOnce({
      id: 'evt_checkout_1',
      type: 'checkout.session.completed',
      subscriptionId: 'sub_123',
      customerId: 'cus_123',
      accountId: ACCOUNT_ID,
    })
    gateway.retrieveSubscription.mockResolvedValueOnce(SAMPLE_SNAPSHOT)
    repo.syncSubscriptionFromWebhook.mockResolvedValueOnce({
      duplicate: false,
      subscriptionId: SUB_ID,
      ownerUserId: OWNER_USER_ID,
      notificationType: 'subscription_started',
    })

    await service.handleWebhook(Buffer.from('payload'), 't=1,v1=ok')

    gateway.verifyWebhookEvent.mockReturnValueOnce({
      id: 'evt_del_1',
      type: 'customer.subscription.deleted',
      subscriptionId: 'sub_123',
      customerId: 'cus_123',
    })
    gateway.retrieveSubscription.mockResolvedValueOnce(SAMPLE_SNAPSHOT)
    repo.syncSubscriptionFromWebhook.mockResolvedValueOnce({
      duplicate: false,
      subscriptionId: SUB_ID,
      ownerUserId: OWNER_USER_ID,
      notificationType: 'subscription_ended',
    })

    await service.handleWebhook(Buffer.from('payload'), 't=1,v1=ok')

    gateway.verifyWebhookEvent.mockReturnValueOnce({
      id: 'evt_fail_1',
      type: 'invoice.payment_failed',
      invoiceId: 'in_1',
      subscriptionId: 'sub_123',
      customerId: 'cus_123',
    })
    repo.recordPaymentFailureFromWebhook.mockResolvedValueOnce({
      duplicate: false,
      subscriptionId: SUB_ID,
      ownerUserId: OWNER_USER_ID,
    })

    await service.handleWebhook(Buffer.from('payload'), 't=1,v1=ok')
    expect(published).toEqual([
      {
        type: 'subscription_cancel_scheduled',
        userId: OWNER_USER_ID,
        subscriptionId: SUB_ID,
      },
      {
        type: 'subscription_started',
        userId: OWNER_USER_ID,
        subscriptionId: SUB_ID,
      },
      {
        type: 'subscription_ended',
        userId: OWNER_USER_ID,
        subscriptionId: SUB_ID,
      },
      {
        type: 'subscription_payment_failed',
        userId: OWNER_USER_ID,
        subscriptionId: SUB_ID,
      },
    ])

    gateway.verifyWebhookEvent.mockReturnValueOnce({
      id: 'evt_fail_2',
      type: 'invoice.payment_failed',
      invoiceId: 'in_1',
      subscriptionId: 'sub_123',
      customerId: 'cus_123',
    })
    repo.recordPaymentFailureFromWebhook.mockResolvedValueOnce({
      duplicate: false,
      subscriptionId: SUB_ID,
      ownerUserId: null,
    })

    await service.handleWebhook(Buffer.from('payload'), 't=1,v1=ok')
    expect(published).toHaveLength(4)
  })
})
