import type { Request, RequestHandler } from 'express'
import { AppError } from '../errors/app-error'
import { getAuth } from './auth-context'

export interface AccountResolver {
  getAccountIdOfUser(userId: string): Promise<string>
}

export function getAccountId(req: Request): string {
  if (req.accountId === undefined) {
    throw new AppError('ONBOARDING_REQUIRED')
  }
  return req.accountId
}

export function createRequireAccount(accounts: AccountResolver): RequestHandler {
  return async (req, _res, next) => {
    const { userId } = getAuth(req)
    req.accountId = await accounts.getAccountIdOfUser(userId)
    next()
  }
}
