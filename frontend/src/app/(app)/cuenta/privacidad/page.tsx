import type { Metadata } from 'next'
import { Suspense } from 'react'
import { RetryPanel } from '@/components/molecules/RetryPanel'
import { PrivacyView } from '@/features/account/components/PrivacyView'
import { accountCopy } from '@/features/account/copy'
import { loadPrivacyData } from '@/features/account/queries'

export const metadata: Metadata = {
  title: accountCopy.privacy.metaTitle,
}

function PrivacyLoadingSkeleton() {
  return (
    <div className="flex max-w-[1040px] flex-1 flex-col gap-5" aria-busy="true">
      <div className="h-9 w-40 animate-pulse rounded-xl bg-line-soft" />
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
        <div className="flex flex-col gap-5">
          <div className="h-64 animate-pulse rounded-card bg-line-soft" />
          <div className="h-52 animate-pulse rounded-card bg-line-soft" />
          <div className="h-32 animate-pulse rounded-card bg-line-soft" />
        </div>
        <div className="h-64 animate-pulse rounded-card bg-line-soft" />
      </div>
    </div>
  )
}

async function PrivacyContent() {
  const result = await loadPrivacyData()
  if (result.status === 'error') {
    return (
      <RetryPanel
        message={accountCopy.privacy.loadErrorDescription}
        retryLabel={accountCopy.common.retry}
      />
    )
  }
  return <PrivacyView initialPrivacy={result.privacy} />
}

export default function AccountPrivacyPage() {
  return (
    <Suspense fallback={<PrivacyLoadingSkeleton />}>
      <PrivacyContent />
    </Suspense>
  )
}
