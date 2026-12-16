import 'server-only'
import { cache } from 'react'
import { createApiClient } from '@/lib/api/client'
import { readApiError } from '@/lib/api/errors'
import type { paths } from '@/lib/api/schema'

export type CurrentProfile =
  paths['/api/v1/me']['get']['responses'][200]['content']['application/json']

export type ProfileLookup =
  | { status: 'ready'; profile: CurrentProfile }
  | { status: 'onboarding_required' }
  | { status: 'unauthenticated' }

export const getCurrentProfile = cache(async (): Promise<ProfileLookup> => {
  const client = await createApiClient()
  if (client.status === 'unauthenticated') {
    return { status: 'unauthenticated' }
  }

  const { data, error, response } = await client.api.GET('/api/v1/me')
  if (data !== undefined) {
    return { status: 'ready', profile: data }
  }
  if (response.status === 401) {
    return { status: 'unauthenticated' }
  }

  const apiError = readApiError(error)
  if (apiError.code === 'ONBOARDING_REQUIRED') {
    return { status: 'onboarding_required' }
  }
  throw new Error(`GET /me failed with status ${String(response.status)} (${apiError.code})`)
})
