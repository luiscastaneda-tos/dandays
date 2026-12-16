import 'server-only'
import { headers } from 'next/headers'
import { redirect } from 'next/navigation'
import { describeDevice } from '@/features/account/device-label'
import type { PrivacySettings } from '@/features/account/types'
import { redirectOnAuthError, requireAuthenticatedApi } from '@/lib/api/auth-guard'
import { attempt } from '@/lib/attempt'
import { routes } from '@/lib/routes'
import { createSupabaseServerClient } from '@/lib/supabase/server'

export type SecurityPageData = {
  email: string | null
  emailConfirmed: boolean
  hasEmailProvider: boolean
  hasGoogleProvider: boolean
  hasAppleProvider: boolean
  deviceLabel: string
}

export async function loadSecurityData(): Promise<SecurityPageData> {
  const [headerList, supabase] = await Promise.all([headers(), createSupabaseServerClient()])
  const { data } = await supabase.auth.getUser()
  const authUser = data.user
  if (authUser === null) {
    redirect(routes.authSignOut)
  }
  const providers = new Set(authUser.identities?.map((identity) => identity.provider) ?? [])
  return {
    email: authUser.email ?? null,
    emailConfirmed: Boolean(authUser.email_confirmed_at),
    hasEmailProvider: providers.has('email'),
    hasGoogleProvider: providers.has('google'),
    hasAppleProvider: providers.has('apple'),
    deviceLabel: describeDevice(headerList.get('user-agent')),
  }
}

export type LoadPrivacyResult = { status: 'ok'; privacy: PrivacySettings } | { status: 'error' }

export async function loadPrivacyData(): Promise<LoadPrivacyResult> {
  const api = await requireAuthenticatedApi()

  const response = await attempt(() => api.GET('/api/v1/me/privacy'))
  if (response === null) {
    return { status: 'error' }
  }
  if (response.data === undefined) {
    redirectOnAuthError(response.response.status, response.error)
    return { status: 'error' }
  }
  return { status: 'ok', privacy: response.data }
}
