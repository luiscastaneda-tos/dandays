import type { Metadata } from 'next'
import { LandingPage } from '@/features/landing/components/LandingPage'
import { landingCopy } from '@/features/landing/copy'

export const metadata: Metadata = {
  title: {
    absolute: landingCopy.meta.title,
  },
  description: landingCopy.meta.description,
}

export default function Page() {
  return <LandingPage />
}
