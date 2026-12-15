import type { RequestHandler } from 'express'
import type { AccountResolver } from '../auth/account-context'
import { getAuth } from '../auth/auth-context'
import type { FeatureKey } from './entitlement-keys'
import type { PlanEntitlements } from './plan-entitlements'

export function requireFeature(
  entitlements: PlanEntitlements,
  accounts: AccountResolver,
  feature: FeatureKey,
): RequestHandler {
  return async (req, _res, next) => {
    const { userId } = getAuth(req)
    const accountId = await accounts.getAccountIdOfUser(userId)
    await entitlements.assertFeature(accountId, feature)
    next()
  }
}
