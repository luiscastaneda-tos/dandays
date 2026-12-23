import { Avatar } from '@/components/atoms/Avatar'
import { avatarToneFor } from '@/components/atoms/avatar-tone'
import { Button } from '@/components/atoms/Button'
import { CheckIcon, ClockIcon, MailIcon, SearchIcon } from '@/components/atoms/icons'
import { Spinner } from '@/components/atoms/Spinner'
import { formatAddedDate, formatBirthdayFull } from '@/lib/format-date'
import { initialsOf } from '@/lib/initials'
import { personsCopy } from '@/features/persons/copy'
import type { PersonItem } from '@/features/persons/types'

type PersonDetailsCardProps = {
  person: PersonItem
  cancelingLink: boolean
  onOpenLinkModal: () => void
  onOpenInviteModal: () => void
  onCancelPendingLink: () => void
}

export function PersonDetailsCard({
  person,
  cancelingLink,
  onOpenLinkModal,
  onOpenInviteModal,
  onCancelPendingLink,
}: PersonDetailsCardProps) {
  const { profile, card, form } = personsCopy
  const birthdayFull = formatBirthdayFull(person.birthday)
  const addedLabel = formatAddedDate(person.createdAt)

  return (
    <aside className="flex flex-col gap-4 self-start rounded-card border border-line-soft bg-surface p-5">
      <div className="flex items-center justify-between gap-2">
        <h2 className="m-0 text-base font-semibold text-ink">
          {profile.detailsTitle(person.displayName)}
        </h2>
        {person.linkedUser === null ? (
          <span
            className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${
              person.pendingLink !== null
                ? 'bg-primary-soft text-primary-strong'
                : 'bg-canvas text-muted'
            }`}
          >
            {person.pendingLink !== null ? profile.pendingBadge : card.unlinkedBadge}
          </span>
        ) : null}
      </div>

      {person.linkedUser !== null ? (
        <div className="flex items-center justify-between gap-3 rounded-2xl bg-canvas p-3">
          <div className="flex min-w-0 items-center gap-2.5">
            <Avatar
              src={person.linkedUser.avatarUrl}
              alt={person.linkedUser.displayName}
              initials={initialsOf(person.linkedUser.displayName)}
              size="sm"
              tone={avatarToneFor(person.linkedUser.id)}
            />
            <div className="min-w-0">
              <p className="m-0 truncate text-sm font-semibold text-ink">
                {person.linkedUser.displayName}
              </p>
              <p className="m-0 truncate text-xs text-muted">@{person.linkedUser.username}</p>
            </div>
          </div>
          <span className="inline-flex flex-none items-center gap-1 rounded-full bg-success-soft px-2.5 py-1 text-[11px] font-semibold text-success">
            <CheckIcon size={11} />
            {profile.connectedBadge}
          </span>
        </div>
      ) : null}

      <dl className="m-0 flex flex-col gap-3 text-sm">
        {person.fullName !== null ? (
          <div className="flex items-baseline justify-between gap-4">
            <dt className="text-muted">{profile.labelFullName}</dt>
            <dd className="m-0 text-right font-medium text-ink">{person.fullName}</dd>
          </div>
        ) : null}
        <div className="flex items-baseline justify-between gap-4">
          <dt className="text-muted">{profile.labelNickname}</dt>
          <dd className="m-0 text-right font-medium text-ink">
            {person.nickname ?? profile.emptyValue}
          </dd>
        </div>
        <div className="flex items-baseline justify-between gap-4">
          <dt className="text-muted">{profile.labelRelationship}</dt>
          <dd className="m-0 text-right font-medium text-ink">
            {person.relationship ?? profile.emptyValue}
          </dd>
        </div>
        <div className="flex items-baseline justify-between gap-4">
          <dt className="text-muted">{profile.labelBirthday}</dt>
          <dd className="m-0 text-right font-medium text-ink">
            {birthdayFull ?? profile.emptyValue}
          </dd>
        </div>
        <div className="flex items-baseline justify-between gap-4">
          <dt className="text-muted">{profile.labelLifeStatus}</dt>
          <dd className="m-0 text-right font-medium text-ink">
            {form.lifeStatusOptions[person.lifeStatus]}
          </dd>
        </div>
        <div className="flex items-baseline justify-between gap-4">
          <dt className="text-muted">{profile.labelPhone}</dt>
          <dd className="m-0 text-right font-medium break-all text-ink">
            {person.phone ?? profile.emptyValue}
          </dd>
        </div>
        <div className="flex items-baseline justify-between gap-4">
          <dt className="text-muted">{profile.labelEmail}</dt>
          <dd className="m-0 text-right font-medium break-all text-ink">
            {person.email ?? profile.emptyValue}
          </dd>
        </div>
        <div className="flex items-baseline justify-between gap-4">
          <dt className="text-muted">{profile.labelTags}</dt>
          <dd className="m-0 text-right font-medium text-ink">
            {person.tags.length > 0
              ? person.tags.map((tag) => tag.name).join(', ')
              : profile.emptyValue}
          </dd>
        </div>
        <div className="flex items-baseline justify-between gap-4">
          <dt className="text-muted">{profile.labelAddedAt}</dt>
          <dd className="m-0 text-right font-medium text-ink">
            {addedLabel === '' ? profile.emptyValue : addedLabel}
          </dd>
        </div>
      </dl>

      {person.linkedUser === null && person.pendingLink !== null ? (
        <div className="flex flex-col gap-2.5 border-t border-divider-soft pt-4">
          <div className="flex items-center gap-2 rounded-2xl bg-primary-soft/55 px-3 py-2.5 text-xs font-medium text-primary-strong">
            <ClockIcon size={15} className="flex-none" />
            <span className="truncate">
              {profile.pendingSentTo(person.pendingLink.toUser.username)}
            </span>
          </div>
          <Button
            variant="danger-ghost"
            size="sm"
            disabled={cancelingLink}
            onClick={onCancelPendingLink}
            className="w-full"
          >
            {cancelingLink ? <Spinner size={14} /> : null}
            {profile.cancelPendingRequest}
          </Button>
        </div>
      ) : person.linkedUser === null ? (
        <div className="flex flex-col gap-2 border-t border-divider-soft pt-4">
          <p className="m-0 text-xs text-muted">{profile.unlinkedPrompt}</p>
          <Button variant="secondary" size="sm" onClick={onOpenLinkModal} className="w-full">
            <SearchIcon size={15} />
            {profile.linkAccount}
          </Button>
          <Button variant="secondary" size="sm" onClick={onOpenInviteModal} className="w-full">
            <MailIcon size={15} />
            {profile.inviteByEmail}
          </Button>
        </div>
      ) : null}
    </aside>
  )
}
