import type { Metadata } from 'next'
import { Suspense } from 'react'
import { RetryPanel } from '@/components/molecules/RetryPanel'
import {
  MembershipView,
  type StripeReturnMode,
} from '@/features/membership/components/MembershipView'
import { membershipCopy } from '@/features/membership/copy'
import {
  loadMembershipCatalog,
  loadMembershipInvoices,
  loadMembershipSummary,
} from '@/features/membership/queries'

export const metadata: Metadata = {
  title: membershipCopy.meta.title,
}

type SearchParamsInput = Promise<{
  readonly pago?: string | string[]
  readonly espacio?: string | string[]
}>

function resolveStripeReturnMode(
  pago: string | string[] | undefined,
  espacio: string | string[] | undefined,
): StripeReturnMode {
  if (pago === 'listo') {
    return 'checkout_ready'
  }
  if (pago === 'cancelado') {
    return 'checkout_canceled'
  }
  if (espacio === 'confirmar') {
    return 'addon_confirm'
  }
  return null
}

function MembershipLoadingSkeleton() {
  return (
    <div className="flex max-w-[1060px] flex-1 flex-col gap-5" aria-busy="true">
      <div className="h-9 w-44 animate-pulse rounded-xl bg-line-soft" />
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-[1.55fr_1fr]">
        <div className="flex flex-col gap-5">
          <div className="h-52 animate-pulse rounded-card bg-line-soft" />
          <div className="h-60 animate-pulse rounded-card bg-line-soft" />
        </div>
        <div className="flex flex-col gap-5">
          <div className="h-44 animate-pulse rounded-card bg-line-soft" />
          <div className="h-44 animate-pulse rounded-card bg-line-soft" />
        </div>
      </div>
    </div>
  )
}

async function MembershipContent({ searchParams }: { searchParams: SearchParamsInput }) {
  const [params, summary, catalog] = await Promise.all([
    searchParams,
    loadMembershipSummary(),
    loadMembershipCatalog(),
  ])

  if (summary.status === 'error') {
    return (
      <RetryPanel
        message={membershipCopy.common.errorDescription}
        retryLabel={membershipCopy.common.retry}
      />
    )
  }

  const invoices =
    summary.data.role === 'owner' && summary.data.billingEnabled && summary.data.billing !== null
      ? await loadMembershipInvoices(3)
      : []

  return (
    <MembershipView
      initialMembership={summary.data}
      catalogAddons={catalog.status === 'ok' ? catalog.data.addons : []}
      invoices={invoices}
      stripeReturnMode={resolveStripeReturnMode(params.pago, params.espacio)}
    />
  )
}

export default function AccountBillingPage({ searchParams }: { searchParams: SearchParamsInput }) {
  return (
    <Suspense fallback={<MembershipLoadingSkeleton />}>
      <MembershipContent searchParams={searchParams} />
    </Suspense>
  )
}
