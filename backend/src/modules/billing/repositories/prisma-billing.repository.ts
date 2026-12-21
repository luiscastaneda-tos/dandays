import {
  Prisma,
  type PrismaClient,
  type SubscriptionStatus,
} from '../../../generated/prisma/client'
import type {
  GatewayBillingInterval,
  RemoteSubscriptionSnapshot,
} from '../../../shared/billing/payment-gateway'
import type { BillingRepository } from '../billing.repository'
import type {
  ActivePlanPriceLookup,
  AddonCheckoutContext,
  CheckoutAccountContext,
  ManageSubscriptionAddonContext,
  PaymentFailedOutcome,
  SyncSubscriptionOutcome,
  SyncSubscriptionParams,
} from '../billing.types'

async function claimStripeEvent(tx: Prisma.TransactionClient, eventId: string): Promise<boolean> {
  const inserted = await tx.$queryRaw<{ id: string }[]>`
    INSERT INTO stripe_events (id)
    VALUES (${eventId})
    ON CONFLICT (id) DO NOTHING
    RETURNING id
  `
  return inserted.length > 0
}

async function moveAccountToFreePlan(tx: Prisma.TransactionClient, accountId: string) {
  const freePlan = await tx.plan.findUnique({
    where: { key: 'free' },
    select: { id: true },
  })
  if (freePlan === null) {
    throw new Error('Free plan is missing from plans table')
  }
  const existingFree = await tx.subscription.findFirst({
    where: {
      ownerAccountId: accountId,
      planId: freePlan.id,
      stripeSubscriptionId: null,
    },
    orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
    select: { id: true },
  })

  let targetSubscriptionId: string
  if (existingFree !== null) {
    await tx.subscription.update({
      where: { id: existingFree.id },
      data: {
        status: 'active',
        cancelAtPeriodEnd: false,
      },
    })
    targetSubscriptionId = existingFree.id
  } else {
    const created = await tx.subscription.create({
      data: {
        planId: freePlan.id,
        ownerAccountId: accountId,
        status: 'active',
      },
      select: { id: true },
    })
    targetSubscriptionId = created.id
  }

  await tx.subscriptionAccount.upsert({
    where: { accountId },
    update: { subscriptionId: targetSubscriptionId },
    create: { accountId, subscriptionId: targetSubscriptionId },
  })
}

function mapRemoteStatus(status: RemoteSubscriptionSnapshot['status']): SubscriptionStatus {
  switch (status) {
    case 'active':
    case 'trialing':
      return 'active'
    case 'past_due':
      return 'past_due'
    case 'canceled':
    case 'incomplete':
    case 'incomplete_expired':
    case 'unpaid':
    case 'paused':
      return 'canceled'
  }
}

export class PrismaBillingRepository implements BillingRepository {
  constructor(private readonly prisma: PrismaClient) {}

  async getCheckoutAccountContext(accountId: string): Promise<CheckoutAccountContext | null> {
    const coverage = await this.prisma.subscriptionAccount.findUnique({
      where: { accountId },
      select: {
        subscription: {
          select: {
            id: true,
            ownerAccountId: true,
            stripeCustomerId: true,
            stripeSubscriptionId: true,
            plan: { select: { key: true } },
          },
        },
      },
    })
    if (coverage === null) {
      return null
    }
    return {
      subscriptionId: coverage.subscription.id,
      ownerAccountId: coverage.subscription.ownerAccountId,
      isOwner: coverage.subscription.ownerAccountId === accountId,
      currentPlanKey: coverage.subscription.plan.key,
      stripeCustomerId: coverage.subscription.stripeCustomerId,
      stripeSubscriptionId: coverage.subscription.stripeSubscriptionId,
    }
  }

  async findActivePlanPrice(
    planKey: string,
    interval: GatewayBillingInterval,
  ): Promise<ActivePlanPriceLookup | null> {
    const price = await this.prisma.price.findFirst({
      where: {
        active: true,
        interval,
        stripePriceId: { not: null },
        plan: { key: planKey },
      },
      select: {
        stripePriceId: true,
        plan: { select: { id: true, key: true } },
      },
    })
    if (price?.plan === null || price?.plan === undefined || price.stripePriceId === null) {
      return null
    }
    return {
      planId: price.plan.id,
      planKey: price.plan.key,
      stripePriceId: price.stripePriceId,
    }
  }

  async saveStripeCustomerId(subscriptionId: string, stripeCustomerId: string): Promise<void> {
    await this.prisma.subscription.update({
      where: { id: subscriptionId },
      data: { stripeCustomerId },
    })
  }

  async getAddonCheckoutContext(
    accountId: string,
    addonId: string,
  ): Promise<AddonCheckoutContext | null> {
    const coverage = await this.prisma.subscriptionAccount.findUnique({
      where: { accountId },
      select: {
        subscription: {
          select: {
            id: true,
            ownerAccountId: true,
            billingInterval: true,
            stripeCustomerId: true,
            stripeSubscriptionId: true,
            plan: {
              select: {
                features: { select: { featureKey: true } },
              },
            },
            addons: {
              where: { addonId },
              select: {
                id: true,
                quantity: true,
                stripeSubscriptionItemId: true,
              },
            },
          },
        },
      },
    })
    if (coverage === null) {
      return null
    }

    const sub = coverage.subscription
    const interval = sub.billingInterval
    const addon = await this.prisma.addon.findFirst({
      where: { id: addonId, active: true },
      select: {
        id: true,
        prices: {
          where: {
            active: true,
            ...(interval !== null ? { interval } : {}),
            stripePriceId: { not: null },
          },
          select: { stripePriceId: true },
          take: 1,
        },
      },
    })

    const existing = sub.addons[0] ?? null

    return {
      subscriptionId: sub.id,
      isOwner: sub.ownerAccountId === accountId,
      hasStorageAddonsFeature: sub.plan.features.some((f) => f.featureKey === 'storage_addons'),
      billingInterval: sub.billingInterval,
      stripeCustomerId: sub.stripeCustomerId,
      stripeSubscriptionId: sub.stripeSubscriptionId,
      addon:
        addon === null
          ? null
          : {
              id: addon.id,
              stripePriceId: addon.prices[0]?.stripePriceId ?? null,
            },
      existingSubscriptionAddon: existing,
    }
  }

  async getManageSubscriptionAddonContext(
    accountId: string,
    subscriptionAddonId: string,
  ): Promise<ManageSubscriptionAddonContext | null> {
    const coverage = await this.prisma.subscriptionAccount.findUnique({
      where: { accountId },
      select: {
        subscription: {
          select: {
            id: true,
            ownerAccountId: true,
            stripeSubscriptionId: true,
            addons: {
              where: { id: subscriptionAddonId },
              select: {
                id: true,
                stripeSubscriptionItemId: true,
                cancelAtPeriodEnd: true,
              },
            },
          },
        },
      },
    })
    if (coverage === null) {
      return null
    }
    const sub = coverage.subscription
    return {
      subscriptionId: sub.id,
      isOwner: sub.ownerAccountId === accountId,
      stripeSubscriptionId: sub.stripeSubscriptionId,
      subscriptionAddon: sub.addons[0] ?? null,
    }
  }

  async setSubscriptionAddonCancelAtPeriodEnd(
    subscriptionAddonId: string,
    cancelAtPeriodEnd: boolean,
  ): Promise<void> {
    await this.prisma.subscriptionAddon.update({
      where: { id: subscriptionAddonId },
      data: { cancelAtPeriodEnd },
    })
  }

  async syncSubscriptionFromWebhook(
    params: SyncSubscriptionParams,
  ): Promise<SyncSubscriptionOutcome> {
    return await this.prisma.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`stripe-subscription:${params.snapshot.stripeSubscriptionId}`}))`
      const claimed = await claimStripeEvent(tx, params.eventId)
      if (!claimed) {
        return { duplicate: true, subscriptionId: null, ownerUserId: null, notificationType: null }
      }

      const { snapshot } = params
      const mappedStatus = mapRemoteStatus(snapshot.status)

      const existingByStripe = await tx.subscription.findUnique({
        where: { stripeSubscriptionId: snapshot.stripeSubscriptionId },
        select: {
          id: true,
          ownerAccountId: true,
          status: true,
          cancelAtPeriodEnd: true,
          accounts: { select: { accountId: true } },
        },
      })

      const ownerAccountId =
        existingByStripe?.ownerAccountId ??
        snapshot.metadataAccountId ??
        params.fallbackAccountId ??
        (
          await tx.subscription.findFirst({
            where: { stripeCustomerId: snapshot.stripeCustomerId },
            orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
            select: { ownerAccountId: true },
          })
        )?.ownerAccountId ??
        null

      if (ownerAccountId === null) {
        return { duplicate: false, subscriptionId: null, ownerUserId: null, notificationType: null }
      }

      const ownerMember = await tx.accountMember.findFirst({
        where: { accountId: ownerAccountId, role: 'owner' },
        select: { userId: true },
      })
      const ownerUserId = ownerMember?.userId ?? null

      if (mappedStatus === 'canceled') {
        if (existingByStripe !== null) {
          const wasActive = existingByStripe.status !== 'canceled'
          await tx.familyInvitation.updateMany({
            where: { subscriptionId: existingByStripe.id, status: 'pending' },
            data: { status: 'canceled' },
          })
          await tx.subscriptionAddon.deleteMany({
            where: { subscriptionId: existingByStripe.id },
          })
          await tx.subscription.update({
            where: { id: existingByStripe.id },
            data: {
              status: 'canceled',
              cancelAtPeriodEnd: false,
            },
          })
          const affectedAccountIds = [
            ...new Set([
              existingByStripe.ownerAccountId,
              ...existingByStripe.accounts.map((a) => a.accountId),
            ]),
          ]
          for (const affectedAccountId of affectedAccountIds) {
            await moveAccountToFreePlan(tx, affectedAccountId)
          }
          return {
            duplicate: false,
            subscriptionId: existingByStripe.id,
            ownerUserId,
            notificationType: wasActive ? 'subscription_ended' : null,
          }
        }
        return { duplicate: false, subscriptionId: null, ownerUserId: null, notificationType: null }
      }

      const priceIds = snapshot.items.map((item) => item.priceId)
      const matchedPrices = await tx.price.findMany({
        where: { stripePriceId: { in: priceIds } },
        select: {
          stripePriceId: true,
          planId: true,
          addonId: true,
          plan: {
            select: {
              id: true,
              limits: { where: { limitKey: 'accounts' }, select: { value: true } },
            },
          },
        },
      })

      const planPrice = matchedPrices.find((p) => p.planId !== null && p.plan !== null)
      if (
        planPrice?.planId === null ||
        planPrice?.planId === undefined ||
        planPrice.plan === null
      ) {
        return {
          duplicate: false,
          subscriptionId: existingByStripe?.id ?? null,
          ownerUserId: null,
          notificationType: null,
        }
      }

      const planId = planPrice.planId
      const maxAccounts = Number(planPrice.plan.limits[0]?.value ?? 1n)

      let subscriptionId: string
      if (existingByStripe !== null) {
        await tx.subscription.update({
          where: { id: existingByStripe.id },
          data: {
            planId,
            status: mappedStatus,
            billingInterval: snapshot.interval,
            currentPeriodStart: snapshot.currentPeriodStart,
            currentPeriodEnd: snapshot.currentPeriodEnd,
            cancelAtPeriodEnd: snapshot.cancelAtPeriodEnd,
            stripeCustomerId: snapshot.stripeCustomerId,
          },
        })
        subscriptionId = existingByStripe.id
      } else {
        const created = await tx.subscription.create({
          data: {
            planId,
            ownerAccountId,
            status: mappedStatus,
            billingInterval: snapshot.interval,
            currentPeriodStart: snapshot.currentPeriodStart,
            currentPeriodEnd: snapshot.currentPeriodEnd,
            cancelAtPeriodEnd: snapshot.cancelAtPeriodEnd,
            stripeCustomerId: snapshot.stripeCustomerId,
            stripeSubscriptionId: snapshot.stripeSubscriptionId,
          },
          select: { id: true },
        })
        subscriptionId = created.id

        const previousCoverage = await tx.subscriptionAccount.findUnique({
          where: { accountId: ownerAccountId },
          select: {
            subscriptionId: true,
            subscription: {
              select: {
                ownerAccountId: true,
                stripeSubscriptionId: true,
              },
            },
          },
        })
        if (
          previousCoverage !== null &&
          previousCoverage.subscriptionId !== subscriptionId &&
          previousCoverage.subscription.ownerAccountId === ownerAccountId &&
          previousCoverage.subscription.stripeSubscriptionId === null
        ) {
          await tx.subscription.update({
            where: { id: previousCoverage.subscriptionId },
            data: { status: 'canceled' },
          })
        }

        await tx.subscriptionAccount.upsert({
          where: { accountId: ownerAccountId },
          update: { subscriptionId },
          create: { accountId: ownerAccountId, subscriptionId },
        })
      }

      const addonByPriceId = new Map<string, string>()
      for (const matched of matchedPrices) {
        if (matched.addonId !== null && matched.stripePriceId !== null) {
          addonByPriceId.set(matched.stripePriceId, matched.addonId)
        }
      }

      const activeAddonIds: string[] = []
      for (const item of snapshot.items) {
        const addonId = addonByPriceId.get(item.priceId)
        if (addonId === undefined) {
          continue
        }
        activeAddonIds.push(addonId)
        await tx.subscriptionAddon.upsert({
          where: { subscriptionId_addonId: { subscriptionId, addonId } },
          update: {
            quantity: item.quantity,
            cancelAtPeriodEnd: item.cancelAtPeriodEnd,
            stripeSubscriptionItemId: item.itemId,
          },
          create: {
            subscriptionId,
            addonId,
            quantity: item.quantity,
            cancelAtPeriodEnd: item.cancelAtPeriodEnd,
            stripeSubscriptionItemId: item.itemId,
          },
        })
      }

      await tx.subscriptionAddon.deleteMany({
        where: {
          subscriptionId,
          ...(activeAddonIds.length > 0 ? { addonId: { notIn: activeAddonIds } } : {}),
        },
      })

      if (maxAccounts <= 1) {
        await tx.familyInvitation.updateMany({
          where: { subscriptionId, status: 'pending' },
          data: { status: 'canceled' },
        })
        const otherCovered = await tx.subscriptionAccount.findMany({
          where: { subscriptionId, accountId: { not: ownerAccountId } },
          select: { accountId: true },
        })
        for (const row of otherCovered) {
          await moveAccountToFreePlan(tx, row.accountId)
        }
      }

      const notificationType =
        existingByStripe === null && mappedStatus === 'active'
          ? 'subscription_started'
          : existingByStripe !== null &&
              !existingByStripe.cancelAtPeriodEnd &&
              snapshot.cancelAtPeriodEnd
            ? 'subscription_cancel_scheduled'
            : null

      return { duplicate: false, subscriptionId, ownerUserId, notificationType }
    })
  }

  async recordPaymentFailureFromWebhook(params: {
    readonly eventId: string
    readonly invoiceId: string
    readonly stripeSubscriptionId: string | null
  }): Promise<PaymentFailedOutcome> {
    return await this.prisma.$transaction(async (tx) => {
      if (params.stripeSubscriptionId !== null) {
        await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`stripe-subscription:${params.stripeSubscriptionId}`}))`
      }
      const claimed = await claimStripeEvent(tx, params.eventId)
      if (!claimed) {
        return { duplicate: true, subscriptionId: null, ownerUserId: null }
      }

      if (params.stripeSubscriptionId === null) {
        return { duplicate: false, subscriptionId: null, ownerUserId: null }
      }

      const subscription = await tx.subscription.findUnique({
        where: { stripeSubscriptionId: params.stripeSubscriptionId },
        select: {
          id: true,
          ownerAccount: {
            select: {
              members: {
                where: { role: 'owner' },
                select: { userId: true },
                take: 1,
              },
            },
          },
        },
      })

      if (subscription === null) {
        return { duplicate: false, subscriptionId: null, ownerUserId: null }
      }

      await tx.subscription.update({
        where: { id: subscription.id },
        data: { status: 'past_due' },
      })

      const invoiceDedupeKey = `invoice_payment_failed:${params.invoiceId}`
      const firstNotificationForInvoice = await claimStripeEvent(tx, invoiceDedupeKey)
      const ownerUserId = firstNotificationForInvoice
        ? (subscription.ownerAccount.members[0]?.userId ?? null)
        : null

      return {
        duplicate: false,
        subscriptionId: subscription.id,
        ownerUserId,
      }
    })
  }

  async recordIgnoredEvent(eventId: string): Promise<boolean> {
    return await this.prisma.$transaction(async (tx) => await claimStripeEvent(tx, eventId))
  }
}
