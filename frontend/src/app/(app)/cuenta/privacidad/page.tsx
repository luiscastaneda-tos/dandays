import type { Metadata } from 'next'
import { UnderConstruction } from '@/components/molecules/UnderConstruction'
import { routes } from '@/lib/routes'
import { navigationCopy } from '@/features/navigation/copy'

const { privacy, buildingSuffix, backToProfile } = navigationCopy.accountSections

export const metadata: Metadata = {
  title: privacy.title,
}

export default function AccountPrivacyPage() {
  return (
    <UnderConstruction
      title={privacy.title}
      description={`${privacy.description} ${buildingSuffix}`}
      backHref={routes.accountProfile}
      backLabel={backToProfile}
    />
  )
}
