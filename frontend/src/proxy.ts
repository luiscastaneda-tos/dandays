import { NextResponse, type NextRequest } from 'next/server'
import { redirectKeepingSession, refreshSession } from '@/lib/supabase/proxy'
import {
  guestOnlyRoutes,
  publicRoutePrefixes,
  publicRoutes,
  routes,
  toSafeRedirectPath,
} from '@/lib/routes'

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
    if (!isAuthenticated) {
      return response
    }
    const destination =
      pathname === routes.login
        ? toSafeRedirectPath(request.nextUrl.searchParams.get('next'), routes.home)
        : routes.home
    return redirectKeepingSession(new URL(destination, request.url), response)
  }

  if (pathname === routes.newPassword) {
    return isAuthenticated
      ? response
      : redirectKeepingSession(new URL(routes.linkExpired, request.url), response)
  }

  if (isAuthenticated) {
    return response
  }

  const requestedPath = `${pathname}${request.nextUrl.search}`
  const loginDestination =
    requestedPath === routes.home ? routes.login : routes.loginWithNext(requestedPath)
  return redirectKeepingSession(new URL(loginDestination, request.url), response)
}

export const config = {
  matcher: [
    '/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico|txt|xml)$).*)',
  ],
}
