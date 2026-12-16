import 'server-only'
import createClient, { type Client } from 'openapi-fetch'
import { apiOrigin } from '@/lib/env'
import type { paths } from '@/lib/api/schema'
import { createSupabaseServerClient } from '@/lib/supabase/server'

export type ApiClient = Client<paths>

export type AuthenticatedApi = { status: 'ready'; api: ApiClient } | { status: 'unauthenticated' }

export async function createApiClient(): Promise<AuthenticatedApi> {
  const supabase = await createSupabaseServerClient()
  const { data } = await supabase.auth.getSession()
  const accessToken = data.session?.access_token
  if (accessToken === undefined) {
    return { status: 'unauthenticated' }
  }

  const api = createClient<paths>({
    baseUrl: apiOrigin(),
    headers: { Authorization: `Bearer ${accessToken}` },
  })
  return { status: 'ready', api }
}
