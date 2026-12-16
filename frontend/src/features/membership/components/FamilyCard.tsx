'use client'

import { Avatar } from '@/components/atoms/Avatar'
import { avatarToneFor } from '@/components/atoms/avatar-tone'
import { Button } from '@/components/atoms/Button'
import { PlusIcon, UsersIcon } from '@/components/atoms/icons'
import { DropdownMenu } from '@/components/molecules/DropdownMenu'
import { formatRelativeTime } from '@/lib/format-date'
import { initialsOf } from '@/lib/initials'
import { membershipCopy } from '@/features/membership/copy'
import type {
  MembershipMemberData,
  MembershipSummaryData,
  SentFamilyInvitationItem,
} from '@/features/membership/types'

type FamilyCardProps = {
  membership: MembershipSummaryData
  busyKey: string | null
  onOpenInvite: () => void
  onRequestRemoveMember: (member: MembershipMemberData) => void
  onCancelInvitation: (invitation: SentFamilyInvitationItem) => void
}

export function FamilyCard({
  membership,
  busyKey,
  onOpenInvite,
  onRequestRemoveMember,
  onCancelInvitation,
}: FamilyCardProps) {
  const copy = membershipCopy.family
  const isOwner = membership.role === 'owner'
  const totalOccupied = membership.seats.used + membership.seats.pending
  const freeSlots = Math.max(0, membership.seats.max - totalOccupied)
  const seatPercent =
    membership.seats.max > 0
      ? Math.min(100, Math.round((totalOccupied / membership.seats.max) * 100))
      : 0

  return (
    <section
      aria-labelledby="membership-family-heading"
      className="flex flex-col gap-4 rounded-card border border-line-soft bg-surface p-5 sm:p-6"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex flex-col gap-0.5">
          <h2 id="membership-family-heading" className="m-0 text-base font-semibold text-ink">
            {copy.title}
          </h2>
          <p className="m-0 text-[13px] text-muted">{copy.subtitle}</p>
        </div>
        {isOwner ? (
          <Button size="sm" onClick={onOpenInvite}>
            <PlusIcon size={15} />
            {copy.inviteButton}
          </Button>
        ) : null}
      </div>

      <div className="flex flex-col gap-1.5">
        <div className="flex items-center justify-between text-xs font-medium text-muted">
          <span>{copy.seatsLabel(totalOccupied, membership.seats.max)}</span>
        </div>
        <div className="h-2 w-full overflow-hidden rounded-full bg-canvas">
          <div
            className="h-full rounded-full bg-primary transition-all"
            style={{ width: `${String(seatPercent)}%` }}
          />
        </div>
      </div>

      <ul className="m-0 flex list-none flex-col divide-y divide-line-soft p-0">
        {membership.members.map((member) => {
          const isMemberOwner = member.role === 'owner'
          return (
            <li
              key={member.userId}
              className="flex items-center justify-between gap-3 py-3 first:pt-0 last:pb-0"
            >
              <div className="flex min-w-0 items-center gap-3">
                <Avatar
                  src={member.avatarUrl}
                  alt={member.displayName}
                  initials={initialsOf(member.displayName)}
                  size="sm"
                  tone={avatarToneFor(member.userId)}
                />
                <div className="flex min-w-0 flex-col">
                  <span className="truncate text-sm font-semibold text-ink">
                    {member.displayName}
                  </span>
                  <span className="truncate text-xs text-muted">
                    {isMemberOwner
                      ? copy.ownerBadge
                      : copy.memberSince(member.username, member.joinedAt)}
                  </span>
                </div>
              </div>
              {isOwner && !isMemberOwner ? (
                <>
                  <div className="hidden sm:block">
                    <Button
                      variant="ghost"
                      size="sm"
                      disabled={busyKey !== null}
                      onClick={() => onRequestRemoveMember(member)}
                      className="text-danger hover:bg-danger-soft"
                    >
                      {copy.removeButton}
                    </Button>
                  </div>
                  <div className="sm:hidden">
                    <DropdownMenu
                      triggerLabel={member.displayName}
                      items={[
                        {
                          id: 'remove',
                          label: copy.removeButton,
                          danger: true,
                          onSelect: () => onRequestRemoveMember(member),
                        },
                      ]}
                    />
                  </div>
                </>
              ) : null}
            </li>
          )
        })}

        {isOwner
          ? membership.invitations.map((invitation) => {
              const canceling = busyKey === `cancel:${invitation.id}`
              return (
                <li
                  key={invitation.id}
                  className="flex items-center justify-between gap-3 py-3 first:pt-0 last:pb-0"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <Avatar
                      src={invitation.user.avatarUrl}
                      alt={invitation.user.displayName}
                      initials={initialsOf(invitation.user.displayName)}
                      size="sm"
                      tone={avatarToneFor(invitation.user.userId)}
                    />
                    <div className="flex min-w-0 flex-col gap-0.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="truncate text-sm font-semibold text-ink">
                          {invitation.user.displayName}
                        </span>
                        <span className="inline-flex rounded-full bg-primary-soft px-2 py-0.5 text-[11px] font-medium text-primary">
                          {copy.pendingBadge}
                        </span>
                      </div>
                      <span className="text-xs text-muted">
                        @{invitation.user.username} · {formatRelativeTime(invitation.sentAt)}
                      </span>
                    </div>
                  </div>
                  <Button
                    variant="secondary"
                    size="sm"
                    loading={canceling}
                    disabled={busyKey !== null}
                    onClick={() => onCancelInvitation(invitation)}
                  >
                    {copy.cancelInviteButton}
                  </Button>
                </li>
              )
            })
          : null}

        {isOwner
          ? Array.from({ length: freeSlots }, (_, index) => (
              <li
                key={`free-${String(index)}`}
                className="flex items-center justify-between gap-3 py-3 first:pt-0 last:pb-0"
              >
                <div className="flex items-center gap-3">
                  <span
                    aria-hidden="true"
                    className="inline-flex size-10 items-center justify-center rounded-full border border-dashed border-line bg-canvas text-muted"
                  >
                    <UsersIcon size={16} />
                  </span>
                  <span className="text-sm font-medium text-muted">{copy.freeSlotLabel}</span>
                </div>
                <Button variant="secondary" size="sm" onClick={onOpenInvite}>
                  {copy.inviteButton}
                </Button>
              </li>
            ))
          : null}
      </ul>
    </section>
  )
}
