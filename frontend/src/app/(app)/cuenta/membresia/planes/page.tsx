import type { Metadata } from 'next'
import { Suspense } from 'react'
import { RetryPanel } from '@/components/molecules/RetryPanel'
import { PlansCompareView } from '@/features/membership/components/PlansCompareView'
import { membershipCopy } from '@/features/membership/copy'
import { loadMembershipCatalog, loadMembershipSummary } from '@/features/membership/queries'

export const metadata: Metadata = {
  title: membershipCopy.meta.plansTitle,
}

function PlansLoadingSkeleton() {
  return (
    <div className="flex max-w-[1060px] flex-1 flex-col gap-6" aria-busy="true">
      <div className="h-9 w-52 animate-pulse rounded-xl bg-line-soft" />
      <div className="grid grid-cols-1 gap-5 md:grid-cols-3">
        <div className="h-80 animate-pulse rounded-card bg-line-soft" />
        <div className="h-80 animate-pulse rounded-card bg-line-soft" />
        <div className="h-80 animate-pulse rounded-card bg-line-soft" />
      </div>
    </div>
  )
}

async function PlansContent() {
  const [summary, catalog] = await Promise.all([loadMembershipSummary(), loadMembershipCatalog()])
  if (summary.status === 'error' || catalog.status === 'error') {
    return (
      <RetryPanel
        message={membershipCopy.common.errorDescription}
        retryLabel={membershipCopy.common.retry}
      />
    )
  }
  return <PlansCompareView membership={summary.data} catalog={catalog.data} />
}

export default function AccountPlansPage() {
  return (
    <Suspense fallback={<PlansLoadingSkeleton />}>
      <PlansContent />
    </Suspense>
  )
}
