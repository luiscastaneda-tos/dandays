import { describe, expect, it } from 'vitest'
import { appCopy } from '@/lib/app-copy'
import { authCopy } from '@/features/auth/copy'
import { isEmailTaken, isRateLimited, toAuthMessage } from '@/features/auth/errors'

describe('toAuthMessage', () => {
  it.each([
    ['invalid_credentials', authCopy.errors.invalidCredentials],
    ['email_not_confirmed', authCopy.errors.emailNotConfirmed],
    ['over_request_rate_limit', authCopy.errors.rateLimited],
    ['over_email_send_rate_limit', authCopy.errors.rateLimited],
    ['weak_password', authCopy.errors.weakPassword],
    ['same_password', authCopy.errors.samePassword],
    ['signup_disabled', authCopy.errors.signupDisabled],
    ['email_provider_disabled', authCopy.errors.signupDisabled],
    ['session_not_found', authCopy.errors.sessionExpired],
    ['session_expired', authCopy.errors.sessionExpired],
    ['provider_disabled', authCopy.errors.providerFailed],
    ['oauth_provider_not_supported', authCopy.errors.providerFailed],
  ])('maps %s to Spanish copy', (code, expected) => {
    expect(toAuthMessage({ code })).toBe(expected)
  })

  it.each([undefined, 'unknown_code', 'toString', 'constructor', '__proto__'])(
    'falls back to unexpected message for %j',
    (code) => {
      expect(toAuthMessage({ code })).toBe(appCopy.errors.unexpected)
    },
  )
})

describe('isRateLimited', () => {
  it('returns true only for Supabase rate limit codes', () => {
    expect(isRateLimited({ code: 'over_request_rate_limit' })).toBe(true)
    expect(isRateLimited({ code: 'over_email_send_rate_limit' })).toBe(true)
    expect(isRateLimited({ code: 'invalid_credentials' })).toBe(false)
    expect(isRateLimited({ code: undefined })).toBe(false)
  })
})

describe('isEmailTaken', () => {
  it('returns true only for duplicate user/email codes', () => {
    expect(isEmailTaken({ code: 'user_already_exists' })).toBe(true)
    expect(isEmailTaken({ code: 'email_exists' })).toBe(true)
    expect(isEmailTaken({ code: 'invalid_credentials' })).toBe(false)
    expect(isEmailTaken({ code: undefined })).toBe(false)
  })
})
