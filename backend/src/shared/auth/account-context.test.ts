import type { NextFunction, Request, Response } from 'express'
import { describe, expect, it, vi } from 'vitest'
import { AppError } from '../errors/app-error'
import { type AccountResolver, createRequireAccount, getAccountId } from './account-context'
import type { AuthContext } from './auth-context'

function createRequest(options: { auth?: AuthContext; accountId?: string } = {}): Request {
  return {
    auth: options.auth,
    accountId: options.accountId,
  } as unknown as Request
}

function createResponse(): Response {
  return {} as unknown as Response
}

describe('createRequireAccount', () => {
  it('resolves accountId from req.auth.userId and calls next', async () => {
    const getAccountIdOfUser = vi.fn().mockResolvedValue('account-1')
    const accounts: AccountResolver = { getAccountIdOfUser }
    const middleware = createRequireAccount(accounts)
    const req = createRequest({ auth: { userId: 'user-1', email: 'ana@correo.com' } })
    const next = vi.fn()

    await middleware(req, createResponse(), next as NextFunction)

    expect(getAccountIdOfUser).toHaveBeenCalledWith('user-1')
    expect(req.accountId).toBe('account-1')
    expect(next).toHaveBeenCalledTimes(1)
  })

  it('propagates ONBOARDING_REQUIRED without calling next when user has no account', async () => {
    const onboardingError = new AppError('ONBOARDING_REQUIRED')
    const accounts: AccountResolver = {
      getAccountIdOfUser: vi.fn().mockRejectedValue(onboardingError),
    }
    const middleware = createRequireAccount(accounts)
    const req = createRequest({ auth: { userId: 'user-1', email: 'ana@correo.com' } })
    const next = vi.fn()

    await expect(middleware(req, createResponse(), next as NextFunction)).rejects.toBe(
      onboardingError,
    )
    expect(next).not.toHaveBeenCalled()
  })
})

describe('getAccountId', () => {
  it('returns req.accountId when present and throws ONBOARDING_REQUIRED when absent', () => {
    expect(getAccountId(createRequest({ accountId: 'account-1' }))).toBe('account-1')
    expect(() => getAccountId(createRequest())).toThrow(AppError)
  })
})
