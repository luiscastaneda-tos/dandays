import { AppError } from '../errors/app-error'
import type { FeatureKey, LimitKey } from './entitlement-keys'
import type { EntitlementsProvider } from './entitlements-provider'

const MISSING_LIMIT_MAX = 0

export interface LimitUsage {
  readonly used: number
  readonly max: number
}

export class PlanEntitlements {
  constructor(private readonly provider: EntitlementsProvider) {}

  async assertFeature(accountId: string, feature: FeatureKey): Promise<void> {
    const entitlements = await this.provider.getEntitlements(accountId)
    if (!entitlements.features.has(feature)) {
      throw new AppError('FEATURE_NOT_IN_PLAN', { feature })
    }
  }

  async usageOf(accountId: string, limit: LimitKey): Promise<LimitUsage> {
    const [entitlements, used] = await Promise.all([
      this.provider.getEntitlements(accountId),
      this.provider.getUsage(accountId, limit),
    ])
    return { used, max: entitlements.limits.get(limit) ?? MISSING_LIMIT_MAX }
  }

  async assertWithin(accountId: string, limit: LimitKey, incoming: number): Promise<void> {
    const { used, max } = await this.usageOf(accountId, limit)
    if (used + incoming > max) {
      throw new AppError('PLAN_LIMIT_REACHED', { limit, used, max })
    }
  }
}
