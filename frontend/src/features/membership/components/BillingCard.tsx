'use client'

import { Button } from '@/components/atoms/Button'
import { CreditCardIcon, ExternalLinkIcon } from '@/components/atoms/icons'
import { InlineAlert } from '@/components/molecules/InlineAlert'
import { formatMoney } from '@/lib/format-money'
import { membershipCopy } from '@/features/membership/copy'
import type { BillingPortalFlow, MembershipSummaryData } from '@/features/membership/types'

type BillingCardProps = {
  membership: MembershipSummaryData
  busyKey: string | null
  onOpenPortal: (flow?: BillingPortalFlow) => void
}

function formatBrand(brand: string): string {
  if (brand.length === 0) {
    return 'Tarjeta'
  }
  return brand.charAt(0).toUpperCase() + brand.slice(1)
}

export function BillingCard({ membership, busyKey, onOpenPortal }: BillingCardProps) {
  const copy = membershipCopy.billing
  const isFree = membership.plan.key === 'free'
  const billing = membership.billing

  if (billing === null) {
    return (
      <section
        aria-labelledby="membership-billing-heading"
        className="flex flex-col gap-3 rounded-card border border-line-soft bg-surface p-5 sm:p-6"
      >
        <div className="flex items-center justify-between gap-2">
          <h2 id="membership-billing-heading" className="m-0 text-base font-semibold text-ink">
            {copy.title}
          </h2>
          {membership.billingEnabled ? null : (
            <span className="inline-flex rounded-full bg-surface-hover px-2.5 py-0.5 text-xs font-medium text-muted">
              {membershipCopy.common.comingSoon}
            </span>
          )}
        </div>
        <p className="m-0 text-sm leading-relaxed text-muted">
          {isFree ? copy.freeEmpty : copy.phase1Notice}
        </p>
      </section>
    )
  }

  const periodSuffix =
    membership.plan.interval === 'year' ? copy.perYearSuffix : copy.perMonthSuffix
  const currencyCode = billing.currency.toUpperCase()

  return (
    <section
      aria-labelledby="membership-billing-heading"
      className="flex flex-col gap-4 rounded-card border border-line-soft bg-surface p-5 sm:p-6"
    >
      <h2 id="membership-billing-heading" className="m-0 text-base font-semibold text-ink">
        {copy.title}
      </h2>

      {membership.plan.status === 'past_due' ? (
        <InlineAlert tone="danger">
          <div className="flex flex-col gap-2">
            <strong className="font-semibold">{copy.pastDueTitle}</strong>
            <span>{copy.pastDueText(membership.plan.name)}</span>
            <div>
              <Button
                variant="secondary"
                size="sm"
                loading={busyKey === 'portal:payment_method'}
                disabled={busyKey !== null}
                onClick={() => onOpenPortal('payment_method')}
              >
                {copy.updateCardButton}
                <ExternalLinkIcon size={14} />
              </Button>
            </div>
          </div>
        </InlineAlert>
      ) : null}

      <div className="flex flex-col gap-1">
        <p className="m-0 font-serif text-2xl font-medium text-ink">
          {formatMoney(billing.amountCents, billing.currency)} {currencyCode}{' '}
          <span className="font-sans text-sm font-normal text-muted">{periodSuffix}</span>
        </p>
        {billing.nextChargeAt !== null && !membership.plan.cancelAtPeriodEnd ? (
          <p className="m-0 text-xs text-muted">{copy.nextChargeLine(billing.nextChargeAt)}</p>
        ) : null}
      </div>

      {billing.lines.length > 0 ? (
        <ul className="m-0 flex list-none flex-col gap-1.5 rounded-2xl bg-canvas px-4 py-3 p-0">
          {billing.lines.map((line) => (
            <li
              key={`${line.label}-${String(line.amountCents)}`}
              className="flex items-center justify-between gap-2 text-sm text-ink-soft"
            >
              <span className="truncate">{line.label}</span>
              <span className="flex-none font-medium text-ink">
                {formatMoney(line.amountCents, billing.currency)}
              </span>
            </li>
          ))}
        </ul>
      ) : null}

      {billing.paymentMethod !== null ? (
        <div className="flex items-center gap-2.5 text-sm text-ink-soft">
          <CreditCardIcon size={16} className="flex-none text-muted" />
          <span>
            {copy.cardSummary(
              formatBrand(billing.paymentMethod.brand),
              billing.paymentMethod.last4,
              billing.paymentMethod.expMonth,
              billing.paymentMethod.expYear,
            )}
          </span>
        </div>
      ) : null}

      <div className="flex flex-col gap-2 pt-1">
        <Button
          variant="secondary"
          size="sm"
          loading={busyKey === 'portal:default'}
          disabled={busyKey !== null}
          onClick={() => onOpenPortal()}
          className="w-full justify-center"
        >
          <span>{copy.managePortalButton}</span>
          <ExternalLinkIcon size={14} />
          <span className="sr-only">({copy.opensStripeAria})</span>
        </Button>
        <p className="m-0 text-xs leading-relaxed text-muted">{copy.portalNote}</p>
      </div>
    </section>
  )
}
