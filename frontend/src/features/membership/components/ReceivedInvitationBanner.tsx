'use client'

import { Avatar } from '@/components/atoms/Avatar'
import { avatarToneFor } from '@/components/atoms/avatar-tone'
import { Button } from '@/components/atoms/Button'
import { ExternalLinkIcon } from '@/components/atoms/icons'
import { InlineAlert } from '@/components/molecules/InlineAlert'
import { initialsOf } from '@/lib/initials'
import { membershipCopy } from '@/features/membership/copy'
import type { BillingPortalFlow, ReceivedFamilyInvitationItem } from '@/features/membership/types'

type ReceivedInvitationBannerProps = {
  invitations: readonly ReceivedFamilyInvitationItem[]
  busyKey: string | null
  canOpenPortal: boolean
  onAccept: (invitation: ReceivedFamilyInvitationItem) => void
  onDecline: (invitation: ReceivedFamilyInvitationItem) => void
  onOpenPortal: (flow?: BillingPortalFlow) => void
}

export function ReceivedInvitationBanner({
  invitations,
  busyKey,
  canOpenPortal,
  onAccept,
  onDecline,
  onOpenPortal,
}: ReceivedInvitationBannerProps) {
  if (invitations.length === 0) {
    return null
  }
  const copy = membershipCopy.receivedInvitation

  return (
    <div className="flex flex-col gap-3">
      {invitations.map((invitation) => {
        const accepting = busyKey === `accept:${invitation.id}`
        const declining = busyKey === `decline:${invitation.id}`
        const isBlocked = invitation.blockedReason !== 'none'
        return (
          <section
            key={invitation.id}
            aria-label={copy.title(invitation.from.displayName, invitation.planName)}
            className="flex flex-col gap-4 rounded-card border border-primary/25 bg-primary-soft/55 p-5 sm:p-6"
          >
            <div className="flex items-start gap-3">
              <Avatar
                src={invitation.from.avatarUrl}
                alt={invitation.from.displayName}
                initials={initialsOf(invitation.from.displayName)}
                size="sm"
                tone={avatarToneFor(invitation.from.userId)}
              />
              <div className="flex min-w-0 flex-col gap-1">
                <span className="text-[11px] font-semibold tracking-[0.08em] text-primary">
                  {copy.eyebrow}
                </span>
                <h2 className="m-0 font-serif text-xl leading-snug font-medium text-ink">
                  {copy.title(invitation.from.displayName, invitation.planName)}
                </h2>
              </div>
            </div>

            <ul className="m-0 flex list-disc flex-col gap-1 pl-5 text-sm text-ink-soft">
              {copy.bullets(invitation.from.displayName).map((bullet) => (
                <li key={bullet}>{bullet}</li>
              ))}
            </ul>

            {invitation.blockedReason === 'paid_plan' ? (
              <InlineAlert tone="brand">
                <div className="flex flex-col gap-0.5">
                  <strong className="font-semibold">{copy.blockedPaidTitle}</strong>
                  <span>{copy.blockedPaidText}</span>
                </div>
              </InlineAlert>
            ) : invitation.blockedReason === 'other_family_plan' ? (
              <InlineAlert tone="brand">
                <div className="flex flex-col gap-0.5">
                  <strong className="font-semibold">{copy.blockedOtherFamilyTitle}</strong>
                  <span>{copy.blockedOtherFamilyText}</span>
                </div>
              </InlineAlert>
            ) : null}

            <div className="flex flex-wrap items-center gap-2.5">
              {isBlocked ? null : (
                <Button
                  size="sm"
                  loading={accepting}
                  disabled={busyKey !== null}
                  onClick={() => onAccept(invitation)}
                >
                  {copy.accept}
                </Button>
              )}
              {invitation.blockedReason === 'paid_plan' && canOpenPortal ? (
                <Button
                  size="sm"
                  loading={busyKey === 'portal:cancel'}
                  disabled={busyKey !== null}
                  onClick={() => onOpenPortal('cancel')}
                >
                  <span>{copy.manageBilling}</span>
                  <ExternalLinkIcon size={14} />
                </Button>
              ) : null}
              <Button
                variant="secondary"
                size="sm"
                loading={declining}
                disabled={busyKey !== null}
                onClick={() => onDecline(invitation)}
              >
                {copy.decline}
              </Button>
            </div>
          </section>
        )
      })}
    </div>
  )
}
