'use server'

import { redirect } from 'next/navigation'
import {
  failure,
  parseFormData,
  success,
  type ActionResult,
  type FormActionState,
} from '@/lib/action-result'
import { appCopy } from '@/lib/app-copy'
import { siteUrl } from '@/lib/env'
import { routes, toSafeRedirectPath } from '@/lib/routes'
import { createSupabaseServerClient } from '@/lib/supabase/server'
import { authCopy } from '@/features/auth/copy'
import { isEmailTaken, isRateLimited, toAuthMessage } from '@/features/auth/errors'
import {
  emailOnlySchema,
  loginSchema,
  newPasswordFormSchema,
  signupSchema,
} from '@/features/auth/schemas'

export type SignupOutcome = {
  outcome: 'confirmation_sent' | 'already_registered'
  email: string
}

export type EmailSent = {
  email: string
}

function confirmUrl(next: string): string {
  return siteUrl(`${routes.authConfirm}?next=${encodeURIComponent(next)}`)
}

function isResetInfraOrRateError(error: {
  code: string | undefined
  status: number | undefined
}): boolean {
  return (
    isRateLimited(error) ||
    error.status === undefined ||
    error.status === 0 ||
    error.status === 429 ||
    error.status >= 500
  )
}

export async function loginAction(
  _previous: FormActionState<null>,
  formData: FormData,
): Promise<ActionResult<null>> {
  const parsed = parseFormData(formData, loginSchema)
  if (!parsed.ok) {
    return parsed.result
  }

  const supabase = await createSupabaseServerClient()
  const { error } = await supabase.auth.signInWithPassword(parsed.data)
  if (error !== null) {
    return failure(toAuthMessage(error))
  }

  const rawNext = formData.get('next')
  const destination = toSafeRedirectPath(typeof rawNext === 'string' ? rawNext : null, routes.home)
  redirect(destination)
}

export async function signupAction(
  _previous: FormActionState<SignupOutcome>,
  formData: FormData,
): Promise<ActionResult<SignupOutcome>> {
  const parsed = parseFormData(formData, signupSchema)
  if (!parsed.ok) {
    return parsed.result
  }
  const { name, email, password } = parsed.data

  const supabase = await createSupabaseServerClient()
  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: {
      emailRedirectTo: confirmUrl(routes.home),
      data: { display_name: name },
    },
  })

  if (error !== null) {
    if (isEmailTaken(error)) {
      return success<SignupOutcome>({ outcome: 'already_registered', email })
    }
    if (error.code === 'weak_password') {
      return failure(appCopy.validation.checkFields, { password: [authCopy.errors.weakPassword] })
    }
    return failure(toAuthMessage(error))
  }

  if (data.user !== null && data.user.identities?.length === 0) {
    return success<SignupOutcome>({ outcome: 'already_registered', email })
  }

  if (data.session !== null) {
    redirect(routes.home)
  }

  return success<SignupOutcome>({ outcome: 'confirmation_sent', email })
}

export async function resendConfirmationAction(
  _previous: FormActionState<EmailSent>,
  formData: FormData,
): Promise<ActionResult<EmailSent>> {
  const parsed = parseFormData(formData, emailOnlySchema)
  if (!parsed.ok) {
    return parsed.result
  }

  const supabase = await createSupabaseServerClient()
  const { error } = await supabase.auth.resend({
    type: 'signup',
    email: parsed.data.email,
    options: { emailRedirectTo: confirmUrl(routes.home) },
  })
  if (error !== null) {
    return failure(toAuthMessage(error))
  }

  return success({ email: parsed.data.email })
}

export async function requestPasswordResetAction(
  _previous: FormActionState<EmailSent>,
  formData: FormData,
): Promise<ActionResult<EmailSent>> {
  const parsed = parseFormData(formData, emailOnlySchema)
  if (!parsed.ok) {
    return parsed.result
  }

  const supabase = await createSupabaseServerClient()
  const { error } = await supabase.auth.resetPasswordForEmail(parsed.data.email, {
    redirectTo: confirmUrl(routes.newPassword),
  })
  if (error !== null && isResetInfraOrRateError(error)) {
    return failure(toAuthMessage(error))
  }

  return success({ email: parsed.data.email })
}

export async function updatePasswordAction(
  _previous: FormActionState<null>,
  formData: FormData,
): Promise<ActionResult<null>> {
  const parsed = parseFormData(formData, newPasswordFormSchema)
  if (!parsed.ok) {
    return parsed.result
  }

  const supabase = await createSupabaseServerClient()
  const { data: claims } = await supabase.auth.getClaims()
  if (claims === null) {
    redirect(routes.linkExpired)
  }

  const { error } = await supabase.auth.updateUser({ password: parsed.data.password })
  if (error !== null) {
    if (error.code === 'same_password' || error.code === 'weak_password') {
      return failure(appCopy.validation.checkFields, { password: [toAuthMessage(error)] })
    }
    return failure(toAuthMessage(error))
  }

  await supabase.auth.signOut({ scope: 'others' })

  return success(null)
}

export async function signOutAction(): Promise<void> {
  const supabase = await createSupabaseServerClient()
  await supabase.auth.signOut()
  redirect(routes.login)
}
