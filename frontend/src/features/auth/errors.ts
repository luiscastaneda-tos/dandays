import type { AuthError } from '@supabase/supabase-js'
import { appCopy } from '@/lib/app-copy'
import { authCopy } from '@/features/auth/copy'

const { errors } = authCopy

const messageByCode = new Map<string, string>([
  ['invalid_credentials', errors.invalidCredentials],
  ['email_not_confirmed', errors.emailNotConfirmed],
  ['over_request_rate_limit', errors.rateLimited],
  ['over_email_send_rate_limit', errors.rateLimited],
  ['weak_password', errors.weakPassword],
  ['same_password', errors.samePassword],
  ['signup_disabled', errors.signupDisabled],
  ['email_provider_disabled', errors.signupDisabled],
  ['session_not_found', errors.sessionExpired],
  ['session_expired', errors.sessionExpired],
  ['provider_disabled', errors.providerFailed],
  ['oauth_provider_not_supported', errors.providerFailed],
])

export function toAuthMessage(error: Pick<AuthError, 'code'>): string {
  return (
    (error.code === undefined ? undefined : messageByCode.get(error.code)) ??
    appCopy.errors.unexpected
  )
}

export function isRateLimited(error: Pick<AuthError, 'code'>): boolean {
  return error.code === 'over_request_rate_limit' || error.code === 'over_email_send_rate_limit'
}

export function isEmailTaken(error: Pick<AuthError, 'code'>): boolean {
  return error.code === 'user_already_exists' || error.code === 'email_exists'
}
