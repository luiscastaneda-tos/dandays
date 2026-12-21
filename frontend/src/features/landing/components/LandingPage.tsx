import { LandingFooter } from '@/features/landing/components/LandingFooter'
import { LandingHeader } from '@/features/landing/components/LandingHeader'
import { LandingHero } from '@/features/landing/components/LandingHero'
import { LandingPlans } from '@/features/landing/components/LandingPlans'
import { LandingSections } from '@/features/landing/components/LandingSections'

export function LandingPage() {
  return (
    <div className="flex min-h-dvh flex-col bg-surface text-ink">
      <LandingHeader />
      <main className="flex-1">
        <LandingHero />
        <LandingSections />
        <LandingPlans />
      </main>
      <LandingFooter />
    </div>
  )
}
