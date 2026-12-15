import type { Metadata } from 'next'
import { UnderConstruction } from '@/components/molecules/UnderConstruction'
import { routes } from '@/lib/routes'
import { navigationCopy } from '@/features/navigation/copy'

const { help, buildingSuffix, backToProfile } = navigationCopy.accountSections

export const metadata: Metadata = {
  title: help.title,
}

export default function AccountHelpPage() {
  return (
    <UnderConstruction
      title={help.title}
      description={`${help.description} ${buildingSuffix}`}
      backHref={routes.accountProfile}
      backLabel={backToProfile}
    />
  )
}
