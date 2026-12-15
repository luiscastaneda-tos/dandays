import { NextResponse, type NextRequest } from 'next/server'
import { redirectKeepingSession, refreshSession } from '@/lib/supabase/proxy'
import { guestOnlyRoutes, publicRoutePrefixes, publicRoutes, routes } from '@/lib/routes'

function isPublic(pathname: string): boolean {
  return (
    publicRoutes.includes(pathname) ||
    publicRoutePrefixes.some((prefix) => pathname.startsWith(prefix))
  )
}

export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl

  if (isPublic(pathname)) {
    return NextResponse.next()
  }

  const { response, isAuthenticated } = await refreshSession(request)

  if (guestOnlyRoutes.includes(pathname)) {
    return isAuthenticated
      ? redirectKeepingSession(new URL(routes.home, request.url), response)
      : response
  }

  if (pathname === routes.newPassword) {
    return isAuthenticated
      ? response
      : redirectKeepingSession(new URL(routes.linkExpired, request.url), response)
  }

  return isAuthenticated
    ? response
    : redirectKeepingSession(new URL(routes.login, request.url), response)
}

export const config = {
  matcher: [
    '/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico|txt|xml)$).*)',
  ],
}
