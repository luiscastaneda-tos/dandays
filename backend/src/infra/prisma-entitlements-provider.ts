import type { PrismaClient } from '../generated/prisma/client'
import {
  FEATURE_KEYS,
  type FeatureKey,
  LIMIT_KEYS,
  type LimitKey,
} from '../shared/entitlements/entitlement-keys'
import type {
  Entitlements,
  EntitlementsProvider,
} from '../shared/entitlements/entitlements-provider'

const NO_ENTITLEMENTS: Entitlements = { features: new Set(), limits: new Map() }

function isFeatureKey(value: string): value is FeatureKey {
  return (FEATURE_KEYS as readonly string[]).includes(value)
}

function isLimitKey(value: string): value is LimitKey {
  return (LIMIT_KEYS as readonly string[]).includes(value)
}

export class PrismaEntitlementsProvider implements EntitlementsProvider {
  constructor(private readonly prisma: PrismaClient) {}

  async getEntitlements(accountId: string): Promise<Entitlements> {
    const coverage = await this.prisma.subscriptionAccount.findUnique({
      where: { accountId },
      select: {
        subscription: {
          select: {
            status: true,
            plan: {
              select: {
                features: { select: { featureKey: true } },
                limits: { select: { limitKey: true, value: true } },
              },
            },
          },
        },
      },
    })
    if (coverage?.subscription.status !== 'active') {
      return NO_ENTITLEMENTS
    }
    const { plan } = coverage.subscription
    const features = new Set<FeatureKey>()
    for (const { featureKey } of plan.features) {
      if (isFeatureKey(featureKey)) {
        features.add(featureKey)
      }
    }
    const limits = new Map<LimitKey, number>()
    for (const { limitKey, value } of plan.limits) {
      if (isLimitKey(limitKey)) {
        limits.set(limitKey, Number(value))
      }
    }
    return { features, limits }
  }

  async getUsage(accountId: string, limit: LimitKey): Promise<number> {
    switch (limit) {
      case 'storage_bytes':
        return this.storageBytesUsed(accountId)
      case 'accounts':
        return this.prisma.subscriptionAccount.count({
          where: { subscription: { accounts: { some: { accountId } } } },
        })
    }
  }

  private async storageBytesUsed(accountId: string): Promise<number> {
    const coverage = await this.prisma.subscriptionAccount.findUnique({
      where: { accountId },
      select: { subscriptionId: true },
    })
    const memoryFilter =
      coverage === null
        ? { accountId }
        : {
            account: {
              subscriptionAccount: {
                subscriptionId: coverage.subscriptionId,
              },
            },
          }
    const result = await this.prisma.media.aggregate({
      _sum: { sizeBytes: true },
      where: {
        status: { in: ['ready', 'pending'] },
        memory: memoryFilter,
      },
    })
    return Number(result._sum.sizeBytes ?? 0n)
  }
}
