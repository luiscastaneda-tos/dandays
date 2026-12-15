import { createServerClient } from '@supabase/ssr'
import { NextResponse, type NextRequest } from 'next/server'
import { env } from '@/lib/env'

export type SessionRefresh = {
  response: NextResponse
  isAuthenticated: boolean
}

export async function refreshSession(request: NextRequest): Promise<SessionRefresh> {
  let response = NextResponse.next({ request })

  const supabase = createServerClient(
    env.NEXT_PUBLIC_SUPABASE_URL,
    env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll()
        },
        setAll(cookiesToSet, headers) {
          for (const { name, value } of cookiesToSet) {
            request.cookies.set(name, value)
          }
          response = NextResponse.next({ request })
          for (const { name, value, options } of cookiesToSet) {
            response.cookies.set(name, value, options)
          }
          for (const [key, value] of Object.entries(headers)) {
            response.headers.set(key, value)
          }
        },
      },
    },
  )

  const { data } = await supabase.auth.getClaims()

  return { response, isAuthenticated: data !== null }
}

export function redirectKeepingSession(target: URL, refreshed: NextResponse): NextResponse {
  const redirect = NextResponse.redirect(target)
  for (const cookie of refreshed.cookies.getAll()) {
    redirect.cookies.set(cookie)
  }
  for (const header of ['cache-control', 'expires', 'pragma']) {
    const value = refreshed.headers.get(header)
    if (value !== null) {
      redirect.headers.set(header, value)
    }
  }
  return redirect
}
