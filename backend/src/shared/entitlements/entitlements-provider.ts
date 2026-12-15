import type { FeatureKey, LimitKey } from './entitlement-keys'

export interface Entitlements {
  readonly features: ReadonlySet<FeatureKey>
  readonly limits: ReadonlyMap<LimitKey, number>
}

export interface EntitlementsProvider {
  getEntitlements(accountId: string): Promise<Entitlements>
  getUsage(accountId: string, limit: LimitKey): Promise<number>
}
