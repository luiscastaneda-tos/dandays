'use client'

import { Button } from '@/components/atoms/Button'
import { DownloadIcon, ExternalLinkIcon } from '@/components/atoms/icons'
import { formatLongDate } from '@/lib/format-date'
import { formatMoney } from '@/lib/format-money'
import { membershipCopy } from '@/features/membership/copy'
import type { BillingInvoiceItem, BillingPortalFlow } from '@/features/membership/types'

type InvoicesCardProps = {
  invoices: readonly BillingInvoiceItem[]
  busyKey: string | null
  onOpenPortal: (flow?: BillingPortalFlow) => void
}

export function InvoicesCard({ invoices, busyKey, onOpenPortal }: InvoicesCardProps) {
  if (invoices.length === 0) {
    return null
  }

  const copy = membershipCopy.invoices

  return (
    <section
      aria-labelledby="membership-invoices-heading"
      className="flex flex-col gap-4 rounded-card border border-line-soft bg-surface p-5 sm:p-6"
    >
      <div className="flex items-center justify-between gap-2">
        <h2 id="membership-invoices-heading" className="m-0 text-base font-semibold text-ink">
          {copy.title}
        </h2>
        <Button
          variant="ghost"
          size="sm"
          loading={busyKey === 'portal:default'}
          disabled={busyKey !== null}
          onClick={() => onOpenPortal()}
        >
          <span>{copy.viewAllPortal}</span>
          <ExternalLinkIcon size={14} />
        </Button>
      </div>

      <ul className="m-0 flex list-none flex-col divide-y divide-line-soft p-0">
        {invoices.map((invoice) => {
          const statusLabel =
            invoice.status === 'paid'
              ? copy.statusPaid
              : invoice.status === 'failed'
                ? copy.statusFailed
                : copy.statusOpen
          const statusClass =
            invoice.status === 'paid'
              ? 'bg-emerald-500/10 text-emerald-700'
              : invoice.status === 'failed'
                ? 'bg-danger-soft text-danger'
                : 'bg-warning-soft text-warning'
          const downloadHref = invoice.pdfUrl ?? invoice.hostedInvoiceUrl

          return (
            <li
              key={invoice.id}
              className="flex items-center justify-between gap-3 py-2.5 first:pt-0 last:pb-0"
            >
              <div className="flex min-w-0 flex-col gap-0.5">
                <span className="truncate text-sm font-medium text-ink">{invoice.description}</span>
                <div className="flex flex-wrap items-center gap-2 text-xs text-muted">
                  <span>{formatLongDate(invoice.createdAt)}</span>
                  <span
                    className={`inline-flex rounded-full px-2 py-0.5 font-medium ${statusClass}`}
                  >
                    {statusLabel}
                  </span>
                </div>
              </div>
              <div className="flex flex-none items-center gap-2">
                <span className="text-sm font-semibold text-ink">
                  {formatMoney(invoice.amountCents, invoice.currency)}
                </span>
                {downloadHref !== null ? (
                  <a
                    href={downloadHref}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={`${copy.downloadPdf} (${invoice.description})`}
                    className="inline-flex size-8 items-center justify-center rounded-full text-muted transition-colors hover:bg-surface-hover hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40"
                  >
                    <DownloadIcon size={15} />
                  </a>
                ) : null}
              </div>
            </li>
          )
        })}
      </ul>
    </section>
  )
}
