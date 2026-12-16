'use server'

import { z } from 'zod'
import { accountCopy } from '@/features/account/copy'
import { failure, parseFormData, success, type ActionResult } from '@/lib/action-result'
import { appCopy } from '@/lib/app-copy'
import { siteUrl } from '@/lib/env'
import { newPasswordSchema, passwordRulesCopy } from '@/lib/password-rules'
import { routes } from '@/lib/routes'
import { createEphemeralSupabaseClient, createSupabaseServerClient } from '@/lib/supabase/server'
import { getSessionUser } from '@/lib/supabase/session'

const passwordCopy = accountCopy.security.password

const changePasswordSchema = z
  .object({
    currentPassword: z
      .string({ error: passwordCopy.errors.currentRequired })
      .min(1, { error: passwordCopy.errors.currentRequired }),
    password: newPasswordSchema,
    confirmation: z.string({ error: passwordRulesCopy.mismatchError }),
  })
  .refine((values) => values.password === values.confirmation, {
    error: passwordRulesCopy.mismatchError,
    path: ['confirmation'],
  })

function isRateLimitedError(error: { code?: string; status?: number }): boolean {
  return error.status === 429 || error.code === 'over_request_rate_limit'
}

export async function changePasswordAction(formData: FormData): Promise<ActionResult<null>> {
  const parsed = parseFormData(formData, changePasswordSchema)
  if (!parsed.ok) {
    return parsed.result
  }

  const sessionUser = await getSessionUser()
  if (sessionUser === null || sessionUser.email === null) {
    return failure(passwordCopy.errors.sessionExpired)
  }

  const verifier = createEphemeralSupabaseClient()
  const { error: verifyError } = await verifier.auth.signInWithPassword({
    email: sessionUser.email,
    password: parsed.data.currentPassword,
  })
  if (verifyError !== null) {
    if (isRateLimitedError(verifyError)) {
      return failure(passwordCopy.errors.rateLimited)
    }
    if (verifyError.code === 'invalid_credentials' || verifyError.status === 400) {
      return failure(appCopy.validation.checkFields, {
        currentPassword: [passwordCopy.errors.currentIncorrect],
      })
    }
    return failure(passwordCopy.errors.generic)
  }

  if (parsed.data.currentPassword === parsed.data.password) {
    await verifier.auth.signOut({ scope: 'local' }).catch(() => undefined)
    return failure(appCopy.validation.checkFields, {
      password: [passwordCopy.errors.samePassword],
    })
  }

  const supabase = await createSupabaseServerClient()
  const { error: updateError } = await supabase.auth.updateUser({
    password: parsed.data.password,
  })
  if (updateError !== null) {
    await verifier.auth.signOut({ scope: 'local' }).catch(() => undefined)
    if (updateError.code === 'same_password') {
      return failure(appCopy.validation.checkFields, {
        password: [passwordCopy.errors.samePassword],
      })
    }
    if (updateError.code === 'weak_password') {
      return failure(appCopy.validation.checkFields, {
        password: [passwordCopy.errors.weakPassword],
      })
    }
    if (isRateLimitedError(updateError)) {
      return failure(passwordCopy.errors.rateLimited)
    }
    return failure(passwordCopy.errors.generic)
  }

  const signOutOthersResult = await supabase.auth
    .signOut({ scope: 'others' })
    .catch(() => ({ error: { message: 'sign_out_failed' } }))
  if (signOutOthersResult.error !== null) {
    await verifier.auth.signOut({ scope: 'local' }).catch(() => undefined)
  }
  return success(null)
}

export async function sendRecoveryFromSecurityAction(): Promise<ActionResult<{ email: string }>> {
  const sessionUser = await getSessionUser()
  if (sessionUser === null || sessionUser.email === null) {
    return failure(passwordCopy.errors.sessionExpired)
  }

  const supabase = await createSupabaseServerClient()
  const redirectTo = siteUrl(`${routes.authConfirm}?next=${encodeURIComponent(routes.newPassword)}`)
  const { error } = await supabase.auth.resetPasswordForEmail(sessionUser.email, { redirectTo })
  if (error !== null) {
    if (isRateLimitedError(error)) {
      return failure(passwordCopy.errors.rateLimited)
    }
    return failure(passwordCopy.forgotFailed)
  }
  return success({ email: sessionUser.email })
}

export async function signOutOtherSessionsAction(): Promise<ActionResult<null>> {
  const sessionUser = await getSessionUser()
  if (sessionUser === null) {
    return failure(passwordCopy.errors.sessionExpired)
  }

  const supabase = await createSupabaseServerClient()
  const { error } = await supabase.auth.signOut({ scope: 'others' })
  if (error !== null) {
    return failure(accountCopy.security.sessions.closeError)
  }
  return success(null)
}
