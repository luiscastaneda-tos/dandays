import type { Metadata } from 'next'
import { Suspense } from 'react'
import { SecurityView } from '@/features/account/components/SecurityView'
import { accountCopy } from '@/features/account/copy'
import { loadSecurityData } from '@/features/account/queries'

export const metadata: Metadata = {
  title: accountCopy.security.metaTitle,
}

function SecurityLoadingSkeleton() {
  return (
    <div className="flex max-w-[680px] flex-1 flex-col gap-5" aria-busy="true">
      <div className="h-9 w-56 animate-pulse rounded-xl bg-line-soft" />
      <div className="h-28 animate-pulse rounded-card bg-line-soft" />
      <div className="h-28 animate-pulse rounded-card bg-line-soft" />
      <div className="h-44 animate-pulse rounded-card bg-line-soft" />
      <div className="h-40 animate-pulse rounded-card bg-line-soft" />
    </div>
  )
}

async function SecurityContent() {
  const data = await loadSecurityData()

  return (
    <SecurityView
      email={data.email}
      emailConfirmed={data.emailConfirmed}
      hasEmailProvider={data.hasEmailProvider}
      hasGoogleProvider={data.hasGoogleProvider}
      hasAppleProvider={data.hasAppleProvider}
      deviceLabel={data.deviceLabel}
    />
  )
}

export default function AccountSecurityPage() {
  return (
    <Suspense fallback={<SecurityLoadingSkeleton />}>
      <SecurityContent />
    </Suspense>
  )
}
