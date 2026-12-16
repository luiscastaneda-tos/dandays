import 'server-only'
import { cache } from 'react'
import { createSupabaseServerClient } from '@/lib/supabase/server'

export type SessionUser = {
  id: string
  email: string | null
  displayName: string | null
}

function readDisplayName(metadata: Record<string, unknown> | undefined): string | null {
  const value = metadata?.display_name ?? metadata?.full_name ?? metadata?.name
  return typeof value === 'string' && value.trim() !== '' ? value.trim() : null
}

export const getSessionUser = cache(async (): Promise<SessionUser | null> => {
  const supabase = await createSupabaseServerClient()
  const { data } = await supabase.auth.getClaims()
  if (data === null) {
    return null
  }
  const { claims } = data
  return {
    id: claims.sub,
    email: claims.email ?? null,
    displayName: readDisplayName(claims.user_metadata),
  }
})
