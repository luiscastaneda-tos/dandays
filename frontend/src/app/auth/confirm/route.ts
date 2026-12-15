import { redirect } from 'next/navigation'
import type { NextRequest } from 'next/server'
import { z } from 'zod'
import { routes, toSafeRedirectPath } from '@/lib/routes'
import { createSupabaseServerClient } from '@/lib/supabase/server'

const emailOtpTypeSchema = z.enum([
  'signup',
  'invite',
  'magiclink',
  'recovery',
  'email_change',
  'email',
])

function nonEmpty(value: string | null): string | null {
  return value !== null && value.trim() !== '' ? value : null
}

async function verifyLink(searchParams: URLSearchParams): Promise<boolean> {
  const code = nonEmpty(searchParams.get('code'))
  const tokenHash = nonEmpty(searchParams.get('token_hash'))
  const type = emailOtpTypeSchema.safeParse(searchParams.get('type'))

  if (tokenHash !== null && type.success) {
    const supabase = await createSupabaseServerClient()
    const { error } = await supabase.auth.verifyOtp({ type: type.data, token_hash: tokenHash })
    return error === null
  }

  if (code !== null) {
    const supabase = await createSupabaseServerClient()
    const { error } = await supabase.auth.exchangeCodeForSession(code)
    return error === null
  }

  return false
}

export async function GET(request: NextRequest) {
  const { searchParams } = request.nextUrl
  const fallback = searchParams.get('type') === 'recovery' ? routes.newPassword : routes.home
  const next = toSafeRedirectPath(searchParams.get('next'), fallback)
  const verified = await verifyLink(searchParams)

  redirect(verified ? next : routes.linkExpired)
}
