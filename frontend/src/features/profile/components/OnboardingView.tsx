import { redirect } from 'next/navigation'
import { getCurrentProfile } from '@/lib/api/me'
import { routes } from '@/lib/routes'
import { getSessionUser } from '@/lib/supabase/session'
import { OnboardingForm } from '@/features/profile/components/OnboardingForm'

export async function OnboardingView() {
  const [lookup, user] = await Promise.all([getCurrentProfile(), getSessionUser()])

  switch (lookup.status) {
    case 'unauthenticated':
      return redirect(routes.authSignOut)
    case 'ready':
      return redirect(routes.home)
    case 'onboarding_required':
      return <OnboardingForm suggestedDisplayName={user?.displayName ?? ''} />
  }
}
