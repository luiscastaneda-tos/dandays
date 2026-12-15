'use client'

import NextLink from 'next/link'
import { ChevronRightIcon, LockIcon, MailIcon, StarIcon } from '@/components/atoms/icons'
import { formatStorageBytes } from '@/lib/format-bytes'
import { formatMemberSince } from '@/lib/format-date'
import { routes } from '@/lib/routes'
import { profileCopy } from '@/features/profile/copy'

type AccountShortcutsCardProps = {
  maskedEmail: string | null
  planName: string
  usedBytes: number
  limitBytes: number
  createdAt: string
}

export function AccountShortcutsCard({
  maskedEmail,
  planName,
  usedBytes,
  limitBytes,
  createdAt,
}: AccountShortcutsCardProps) {
  const { edit } = profileCopy
  const ratio = limitBytes > 0 ? Math.min(100, Math.round((usedBytes / limitBytes) * 100)) : 0
  const usedLabel = formatStorageBytes(usedBytes)
  const limitLabel = formatStorageBytes(limitBytes)
  const memberSince = formatMemberSince(createdAt)

  return (
    <section
      aria-label={edit.accountCardTitle}
      className="flex flex-col gap-3 rounded-card border border-line-soft bg-surface p-5"
    >
      <h2 className="m-0 hidden text-base font-semibold text-ink md:block">
        {edit.accountCardTitle}
      </h2>

      <div className="flex flex-col divide-y divide-divider-soft">
        <NextLink
          href={routes.accountSecurity}
          className="flex min-h-14 items-center gap-3 py-2.5 transition-colors hover:text-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
        >
          <span className="flex size-9 flex-none items-center justify-center rounded-xl bg-canvas text-ink-soft">
            <MailIcon size={18} />
          </span>
          <div className="min-w-0 flex-1">
            <p className="m-0 text-sm font-semibold text-ink">{edit.securityTitle}</p>
            <p className="m-0 truncate text-xs text-muted">
              {maskedEmail ?? edit.securityFallback}
            </p>
          </div>
          <ChevronRightIcon size={16} className="flex-none text-muted" />
        </NextLink>

        <NextLink
          href={routes.accountBilling}
          className="flex min-h-14 items-center gap-3 py-2.5 transition-colors hover:text-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
        >
          <span className="flex size-9 flex-none items-center justify-center rounded-xl bg-canvas text-ink-soft">
            <StarIcon size={18} />
          </span>
          <div className="min-w-0 flex-1">
            <div className="flex items-center justify-between gap-2">
              <p className="m-0 text-sm font-semibold text-ink">{edit.planTitle(planName)}</p>
              <span className="text-xs text-muted">{edit.storageLine(usedLabel, limitLabel)}</span>
            </div>
            <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-line-soft">
              <div
                className="h-full rounded-full bg-primary"
                style={{ width: `${String(ratio)}%` }}
              />
            </div>
          </div>
          <ChevronRightIcon size={16} className="flex-none text-muted" />
        </NextLink>

        <NextLink
          href={routes.accountPrivacy}
          className="flex min-h-14 items-center gap-3 py-2.5 transition-colors hover:text-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
        >
          <span className="flex size-9 flex-none items-center justify-center rounded-xl bg-canvas text-ink-soft">
            <LockIcon size={18} />
          </span>
          <div className="min-w-0 flex-1">
            <p className="m-0 text-sm font-semibold text-ink">{edit.privacyTitle}</p>
            <p className="m-0 hidden truncate text-xs text-muted md:block">
              {edit.privacySubtitle}
            </p>
            <p className="m-0 truncate text-xs text-muted md:hidden">
              {edit.privacyMobileSubtitle}
            </p>
          </div>
          <ChevronRightIcon size={16} className="flex-none text-muted" />
        </NextLink>
      </div>

      {memberSince !== '' ? (
        <p className="m-0 pt-1 text-center text-xs text-muted md:text-left">
          {edit.memberSince(memberSince)}
        </p>
      ) : null}
    </section>
  )
}
