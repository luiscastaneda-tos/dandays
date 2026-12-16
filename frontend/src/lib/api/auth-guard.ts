import 'server-only'
import { redirect } from 'next/navigation'
import { createApiClient, type ApiClient } from '@/lib/api/client'
import { readApiError } from '@/lib/api/errors'
import { routes } from '@/lib/routes'

export function redirectOnAuthError(status: number, errorBody: unknown): void {
  const apiError = readApiError(errorBody)
  if (status === 401 || apiError.code === 'UNAUTHORIZED') {
    redirect(routes.authSignOut)
  }
  if (apiError.code === 'ONBOARDING_REQUIRED') {
    redirect(routes.onboarding)
  }
}

export async function requireAuthenticatedApi(): Promise<ApiClient> {
  const client = await createApiClient()
  if (client.status === 'unauthenticated') {
    redirect(routes.authSignOut)
  }
  return client.api
}
