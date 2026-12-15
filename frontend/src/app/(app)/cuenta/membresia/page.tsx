import type { Metadata } from 'next'
import { UnderConstruction } from '@/components/molecules/UnderConstruction'
import { routes } from '@/lib/routes'
import { navigationCopy } from '@/features/navigation/copy'

const { billing, buildingSuffix, backToProfile } = navigationCopy.accountSections

export const metadata: Metadata = {
  title: billing.title,
}

export default function AccountBillingPage() {
  return (
    <UnderConstruction
      title={billing.title}
      description={`${billing.description} ${buildingSuffix}`}
      backHref={routes.accountProfile}
      backLabel={backToProfile}
    />
  )
}
