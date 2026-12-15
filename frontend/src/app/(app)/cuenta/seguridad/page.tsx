import type { Metadata } from 'next'
import { UnderConstruction } from '@/components/molecules/UnderConstruction'
import { routes } from '@/lib/routes'
import { navigationCopy } from '@/features/navigation/copy'

const { security, buildingSuffix, backToProfile } = navigationCopy.accountSections

export const metadata: Metadata = {
  title: security.title,
}

export default function AccountSecurityPage() {
  return (
    <UnderConstruction
      title={security.title}
      description={`${security.description} ${buildingSuffix}`}
      backHref={routes.accountProfile}
      backLabel={backToProfile}
    />
  )
}
