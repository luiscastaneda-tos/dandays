import type { Metadata } from 'next'
import { UnderConstruction } from '@/components/molecules/UnderConstruction'
import { routes } from '@/lib/routes'
import { navigationCopy } from '@/features/navigation/copy'

const { feedback, buildingSuffix, backToProfile } = navigationCopy.accountSections

export const metadata: Metadata = {
  title: feedback.title,
}

export default function AccountFeedbackPage() {
  return (
    <UnderConstruction
      title={feedback.title}
      description={`${feedback.description} ${buildingSuffix}`}
      backHref={routes.accountProfile}
      backLabel={backToProfile}
    />
  )
}
