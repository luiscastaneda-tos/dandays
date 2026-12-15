import { redirect } from 'next/navigation'
import type { NextRequest } from 'next/server'
import { routes, toSafeRedirectPath } from '@/lib/routes'
import { createSupabaseServerClient } from '@/lib/supabase/server'

const oauthFailedPath = `${routes.login}?error=oauth`

export async function GET(request: NextRequest) {
  const { searchParams } = request.nextUrl
  const code = searchParams.get('code')
  const next = toSafeRedirectPath(searchParams.get('next'))

  if (code === null || code.trim() === '') {
    redirect(oauthFailedPath)
  }

  const supabase = await createSupabaseServerClient()
  const { error } = await supabase.auth.exchangeCodeForSession(code)

  redirect(error === null ? next : oauthFailedPath)
}
