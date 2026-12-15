import { redirect } from 'next/navigation'
import type { ReactNode } from 'react'
import { getCurrentProfile } from '@/lib/api/me'
import { routes } from '@/lib/routes'
import { ProfileProvider } from '@/providers/ProfileProvider'

export async function ProfileGate({ children }: { children: ReactNode }) {
  const lookup = await getCurrentProfile()

  switch (lookup.status) {
    case 'unauthenticated':
      return redirect(routes.authSignOut)
    case 'onboarding_required':
      return redirect(routes.onboarding)
    case 'ready':
      return <ProfileProvider profile={lookup.profile}>{children}</ProfileProvider>
  }
}
