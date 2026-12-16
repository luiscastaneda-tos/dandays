'use client'

import { useState } from 'react'
import { Button } from '@/components/atoms/Button'
import { Chip } from '@/components/atoms/Chip'
import { CheckIcon, ChevronLeftIcon, ExternalLinkIcon } from '@/components/atoms/icons'
import { TextLink } from '@/components/atoms/Link'
import { callServerAction } from '@/lib/action-result'
import { formatStorageGb } from '@/lib/format-bytes'
import { formatMoney } from '@/lib/format-money'
import { routes } from '@/lib/routes'
import { createCheckoutAction, createPortalAction } from '@/features/membership/actions'
import { membershipCopy } from '@/features/membership/copy'
import type {
  BillingInterval,
  MembershipCatalogData,
  MembershipSummaryData,
} from '@/features/membership/types'
import { useToast } from '@/providers/ToastProvider'

type PlansCompareViewProps = {
  membership: MembershipSummaryData
  catalog: MembershipCatalogData
}

function getAvailableIntervals(catalog: MembershipCatalogData): readonly BillingInterval[] {
  const found = new Set<BillingInterval>()
  for (const plan of catalog.plans) {
    for (const price of plan.prices) {
      found.add(price.interval)
    }
  }
  const ordered: BillingInterval[] = []
  if (found.has('month')) {
    ordered.push('month')
  }
  if (found.has('year')) {
    ordered.push('year')
  }
  return ordered.length > 0 ? ordered : ['month']
}

export function PlansCompareView({ membership, catalog }: PlansCompareViewProps) {
  const toast = useToast()
  const copy = membershipCopy.plans
  const common = membershipCopy.common
  const availableIntervals = getAvailableIntervals(catalog)
  const initialInterval: BillingInterval =
    membership.plan.interval !== null && availableIntervals.includes(membership.plan.interval)
      ? membership.plan.interval
      : (availableIntervals[0] ?? 'month')

  const [interval, setInterval] = useState<BillingInterval>(initialInterval)
  const [busyPlanKey, setBusyPlanKey] = useState<string | null>(null)

  const isOwner = membership.role === 'owner'
  const isCurrentFree = membership.plan.key === 'free'
  const showIntervalToggle = availableIntervals.length > 1

  async function handlePlanAction(planKey: string) {
    setBusyPlanKey(planKey)
    if (isCurrentFree && (planKey === 'personal' || planKey === 'family')) {
      const result = await callServerAction(
        () => createCheckoutAction(planKey, interval),
        membershipCopy.errors.unexpected,
      )
      setBusyPlanKey(null)
      if (!result.ok) {
        toast.error(result.error.message)
        return
      }
      window.location.assign(result.data.url)
      return
    }

    const flow = planKey === 'free' ? 'cancel' : 'update_plan'
    const result = await callServerAction(
      () => createPortalAction(flow),
      membershipCopy.errors.unexpected,
    )
    setBusyPlanKey(null)
    if (!result.ok) {
      toast.error(result.error.message)
      return
    }
    window.location.assign(result.data.url)
  }

  return (
    <div className="flex flex-1 flex-col gap-6 pb-10">
      <div className="flex flex-col gap-2">
        <TextLink
          href={routes.accountBilling}
          className="inline-flex items-center gap-1 text-sm font-medium text-muted no-underline hover:text-ink"
        >
          <ChevronLeftIcon size={16} />
          {membershipCopy.header.backToMembership}
        </TextLink>
        <h1 className="m-0 font-serif text-[32px] leading-tight font-medium tracking-[-0.02em] text-ink">
          {copy.title}
        </h1>
        <p className="m-0 text-[15px] text-muted">{copy.subtitle}</p>
      </div>

      {showIntervalToggle ? (
        <div role="radiogroup" aria-label={copy.intervalLabel} className="flex flex-wrap gap-2">
          <Chip
            role="radio"
            aria-checked={interval === 'month'}
            selected={interval === 'month'}
            onClick={() => setInterval('month')}
            className="px-4 text-sm"
          >
            {copy.monthly}
          </Chip>
          <Chip
            role="radio"
            aria-checked={interval === 'year'}
            selected={interval === 'year'}
            onClick={() => setInterval('year')}
            className="px-4 text-sm"
          >
            {copy.yearly}
          </Chip>
        </div>
      ) : null}

      <div className="grid max-w-[1060px] grid-cols-1 gap-5 md:grid-cols-3">
        {catalog.plans.map((plan) => {
          const isCurrent = plan.key === membership.plan.key
          const isFree = plan.key === 'free'
          const storageBytes = plan.limits.storage_bytes ?? 0
          const maxAccounts = plan.limits.accounts ?? 1
          const hasAddons = plan.features.includes('storage_addons')
          const activePrice = plan.prices.find((price) => price.interval === interval) ?? null
          const canTriggerStripe =
            membership.billingEnabled &&
            isOwner &&
            !isCurrent &&
            (isFree ? !isCurrentFree : activePrice !== null)

          const featureLines = [
            maxAccounts > 1
              ? `${formatStorageGb(storageBytes)} compartidos`
              : `${formatStorageGb(storageBytes)} de espacio`,
            maxAccounts > 1
              ? `Hasta ${String(maxAccounts)} cuentas, cada quien con la suya`
              : '1 cuenta',
            ...copy.sharedFeatures,
            ...(hasAddons ? [copy.addonsAvailable] : []),
          ]

          return (
            <section
              key={plan.id}
              aria-labelledby={`plan-card-${plan.key}`}
              className={`flex flex-col justify-between gap-5 rounded-card border bg-surface p-6 ${
                isCurrent ? 'border-primary ring-1 ring-primary/30' : 'border-line-soft'
              }`}
            >
              <div className="flex flex-col gap-4">
                <div className="flex items-center justify-between gap-2">
                  <h2
                    id={`plan-card-${plan.key}`}
                    className="m-0 font-serif text-2xl font-medium text-ink"
                  >
                    {plan.name}
                  </h2>
                  {isCurrent ? (
                    <span className="inline-flex rounded-full bg-primary-soft px-2.5 py-0.5 text-xs font-semibold text-primary">
                      {copy.currentPlanBadge}
                    </span>
                  ) : null}
                </div>

                <div className="flex items-baseline gap-1.5">
                  {isFree ? (
                    <>
                      <span className="font-serif text-3xl font-medium text-ink">
                        {copy.freePrice}
                      </span>
                      <span className="text-sm text-muted">{copy.freePeriod}</span>
                    </>
                  ) : activePrice !== null ? (
                    <>
                      <span className="font-serif text-3xl font-medium text-ink">
                        {formatMoney(activePrice.amountCents, activePrice.currency)}
                      </span>
                      <span className="text-sm text-muted">
                        {interval === 'year' ? copy.perYear : copy.perMonth}
                      </span>
                    </>
                  ) : (
                    <span className="text-sm font-medium text-muted">{copy.pricePending}</span>
                  )}
                </div>

                <ul className="m-0 flex list-none flex-col gap-2.5 p-0">
                  {featureLines.map((line) => (
                    <li key={line} className="flex items-start gap-2 text-sm text-ink-soft">
                      <span aria-hidden="true" className="mt-0.5 flex-none text-primary">
                        <CheckIcon size={15} />
                      </span>
                      <span>{line}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="flex flex-col gap-1.5 pt-2">
                {isCurrent ? (
                  <Button variant="secondary" size="sm" disabled className="w-full">
                    {copy.currentPlanCta}
                  </Button>
                ) : canTriggerStripe ? (
                  <Button
                    variant={isFree ? 'secondary' : 'primary'}
                    size="sm"
                    loading={busyPlanKey === plan.key}
                    disabled={busyPlanKey !== null}
                    onClick={() => void handlePlanAction(plan.key)}
                    className="w-full justify-center"
                  >
                    <span>
                      {isCurrentFree ? copy.choosePlan(plan.name) : copy.changeToPlan(plan.name)}
                    </span>
                    <ExternalLinkIcon size={14} />
                  </Button>
                ) : (
                  <>
                    <Button variant="primary" size="sm" disabled className="w-full">
                      {isCurrentFree ? copy.choosePlan(plan.name) : copy.changeToPlan(plan.name)}
                    </Button>
                    <span className="text-center text-xs text-muted">
                      {membership.billingEnabled ? copy.pricePending : common.comingSoon}
                    </span>
                  </>
                )}
              </div>
            </section>
          )
        })}
      </div>

      <section
        aria-labelledby="plans-faq-heading"
        className="flex max-w-[1060px] flex-col gap-4 rounded-card border border-line-soft bg-surface p-5 sm:p-6"
      >
        <h2 id="plans-faq-heading" className="m-0 text-base font-semibold text-ink">
          {copy.faqTitle}
        </h2>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          {copy.faqs.map((faq) => (
            <div key={faq.q} className="flex flex-col gap-1">
              <h3 className="m-0 text-sm font-semibold text-ink">{faq.q}</h3>
              <p className="m-0 text-xs leading-relaxed text-muted">{faq.a}</p>
            </div>
          ))}
        </div>
        <p className="m-0 text-xs text-muted">
          {membership.billingEnabled ? copy.footerNoteStripe : copy.footerNote}
        </p>
      </section>
    </div>
  )
}
