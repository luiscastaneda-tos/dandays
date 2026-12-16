'use client'

import { Avatar } from '@/components/atoms/Avatar'
import { avatarToneFor } from '@/components/atoms/avatar-tone'
import { ButtonLink } from '@/components/atoms/Link'
import { InlineAlert } from '@/components/molecules/InlineAlert'
import { formatStorageGb } from '@/lib/format-bytes'
import { initialsOf } from '@/lib/initials'
import { routes } from '@/lib/routes'
import { membershipCopy } from '@/features/membership/copy'
import type { MembershipSummaryData } from '@/features/membership/types'

const MEMBER_BAR_COLORS = ['bg-primary', 'bg-amber-500', 'bg-emerald-500', 'bg-sky-500'] as const

type StorageCardProps = {
  membership: MembershipSummaryData
}

export function StorageCard({ membership }: StorageCardProps) {
  const { storage, plan, seats } = membership
  const copy = membershipCopy.storage
  const isMultiAccount = seats.max > 1
  const usedBytes = storage.usedBytes
  const limitBytes = storage.limitBytes
  const isOverQuota = limitBytes > 0 && usedBytes > limitBytes
  const ratio = limitBytes > 0 ? usedBytes / limitBytes : 0
  const percent = Math.round(ratio * 100)
  const isAlmostFull = !isOverQuota && ratio >= 0.9
  const remainingBytes = Math.max(0, limitBytes - usedBytes)
  const overBytes = Math.max(0, usedBytes - limitBytes)

  const addonSum =
    storage.extraBytes > 0
      ? copy.addonSum(plan.name, storage.planBytes, storage.extraBytes, limitBytes)
      : null

  return (
    <section
      aria-labelledby="membership-storage-heading"
      className="flex flex-col gap-4 rounded-card border border-line-soft bg-surface p-5 sm:p-6"
    >
      <div className="flex flex-col gap-1">
        <h2 id="membership-storage-heading" className="m-0 text-base font-semibold text-ink">
          {isMultiAccount ? copy.titleShared : copy.titleSingle}
        </h2>
        <div className="flex flex-wrap items-baseline gap-2">
          <span
            className={`font-serif text-[32px] leading-tight font-medium tracking-[-0.02em] ${
              isOverQuota ? 'text-danger' : 'text-ink'
            }`}
          >
            {formatStorageGb(usedBytes)}
          </span>
          <span className="text-sm text-muted">
            {isOverQuota
              ? copy.ofTotalOver(limitBytes, overBytes)
              : copy.ofTotalRemaining(limitBytes, remainingBytes)}
          </span>
        </div>
      </div>

      <div
        role="meter"
        aria-valuenow={usedBytes}
        aria-valuemin={0}
        aria-valuemax={Math.max(1, limitBytes)}
        aria-valuetext={copy.meterAria(usedBytes, limitBytes)}
        className="h-3 w-full overflow-hidden rounded-full bg-canvas"
      >
        {isOverQuota ? (
          <div className="h-full w-full rounded-full bg-danger" />
        ) : isMultiAccount && storage.byMember.length > 0 ? (
          <div className="flex h-full w-full" aria-hidden="true">
            {storage.byMember.map((member, index) => {
              const widthPct =
                limitBytes > 0 ? Math.min(100, (member.usedBytes / limitBytes) * 100) : 0
              const colorClass = MEMBER_BAR_COLORS[index % MEMBER_BAR_COLORS.length] ?? 'bg-primary'
              return widthPct > 0 ? (
                <div
                  key={member.userId}
                  className={`h-full ${colorClass} first:rounded-l-full last:rounded-r-full`}
                  style={{ width: `${String(widthPct)}%` }}
                />
              ) : null
            })}
          </div>
        ) : (
          <div
            className={`h-full rounded-full ${isAlmostFull ? 'bg-warning' : 'bg-primary'}`}
            style={{ width: `${String(Math.min(100, Math.max(usedBytes > 0 ? 2 : 0, percent)))}%` }}
          />
        )}
      </div>

      {isOverQuota ? (
        <InlineAlert tone="danger">
          <div className="flex flex-col gap-2">
            <strong className="font-semibold">{copy.overQuotaTitle}</strong>
            <span>
              {isMultiAccount
                ? copy.overQuotaSharedText(usedBytes, limitBytes)
                : copy.overQuotaSingleText(usedBytes, limitBytes)}
            </span>
            {membership.role === 'owner' ? (
              <div className="pt-0.5">
                <ButtonLink href={routes.accountPlans} variant="secondary" size="sm">
                  {membershipCopy.planCard.viewPlans}
                </ButtonLink>
              </div>
            ) : null}
          </div>
        </InlineAlert>
      ) : isAlmostFull ? (
        <InlineAlert tone="brand">
          <div className="flex flex-col gap-2">
            <strong className="font-semibold">{copy.almostFullTitle}</strong>
            <span>{copy.almostFullText(percent, limitBytes)}</span>
            {membership.role === 'owner' ? (
              <div className="pt-0.5">
                <ButtonLink href={routes.accountPlans} variant="secondary" size="sm">
                  {membershipCopy.planCard.viewPlans}
                </ButtonLink>
              </div>
            ) : null}
          </div>
        </InlineAlert>
      ) : null}

      {addonSum !== null ? (
        <div className="rounded-2xl bg-canvas px-4 py-3 text-sm text-ink-soft">
          <strong className="font-semibold text-ink">{addonSum.planGb}</strong> {addonSum.planLabel}{' '}
          + <strong className="font-semibold text-ink">{addonSum.extraGb}</strong> extra ={' '}
          <strong className="font-semibold text-ink">{addonSum.totalGb}</strong>
        </div>
      ) : null}

      {isMultiAccount && storage.byMember.length > 0 ? (
        <ul className="m-0 flex list-none flex-col divide-y divide-line-soft p-0">
          {storage.byMember.map((member, index) => {
            const dotColor = MEMBER_BAR_COLORS[index % MEMBER_BAR_COLORS.length] ?? 'bg-primary'
            return (
              <li
                key={member.userId}
                className="flex items-center justify-between gap-3 py-2.5 first:pt-0 last:pb-0"
              >
                <div className="flex min-w-0 items-center gap-2.5">
                  <span
                    aria-hidden="true"
                    className={`size-2.5 flex-none rounded-full ${dotColor}`}
                  />
                  <Avatar
                    src={member.avatarUrl}
                    alt={member.displayName}
                    initials={initialsOf(member.displayName)}
                    size="xs"
                    tone={avatarToneFor(member.userId)}
                  />
                  <span className="truncate text-sm font-medium text-ink">
                    {member.displayName}
                    {member.isMe ? copy.youSuffix : ''}
                  </span>
                </div>
                <span className="flex-none text-sm font-semibold text-ink-soft">
                  {formatStorageGb(member.usedBytes)}
                </span>
              </li>
            )
          })}
        </ul>
      ) : null}

      <p className="m-0 text-xs leading-relaxed text-muted">
        {isMultiAccount ? copy.noteShared : copy.noteSingle}
      </p>
    </section>
  )
}
