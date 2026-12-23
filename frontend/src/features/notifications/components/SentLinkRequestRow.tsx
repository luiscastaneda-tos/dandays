'use client'

import { Avatar } from '@/components/atoms/Avatar'
import { avatarToneFor } from '@/components/atoms/avatar-tone'
import { Button } from '@/components/atoms/Button'
import { LinkIcon } from '@/components/atoms/icons'
import { formatRelativeTime } from '@/lib/format-date'
import { initialsOf } from '@/lib/initials'
import { notificationsCopy } from '@/features/notifications/copy'
import type { SentLinkRequestItem } from '@/features/notifications/types'

type SentLinkRequestRowProps = {
  item: SentLinkRequestItem
  isBusy: boolean
  onCancelClick: (item: SentLinkRequestItem) => void
}

export function SentLinkRequestRow({ item, isBusy, onCancelClick }: SentLinkRequestRowProps) {
  const { sent } = notificationsCopy
  const relativeTime = formatRelativeTime(item.createdAt)
  const nickname = item.person.nickname?.trim() ?? ''
  const subtitle =
    nickname !== ''
      ? sent.linkRequestSubtitle(nickname, relativeTime)
      : sent.linkRequestSubtitleFallback(relativeTime)

  return (
    <li className="flex flex-col gap-3 rounded-2xl border border-line-soft bg-surface p-4 sm:flex-row sm:items-center sm:justify-between">
      <div className="flex min-w-0 items-start gap-3">
        <div className="relative flex-none">
          <Avatar
            src={item.toUser.avatarUrl}
            alt={item.toUser.displayName}
            initials={initialsOf(item.toUser.displayName)}
            size="sm"
            tone={avatarToneFor(item.toUser.userId)}
          />
          <span
            aria-hidden="true"
            className="border-surface bg-primary-soft text-primary absolute -right-1 -bottom-1 inline-flex size-5 items-center justify-center rounded-full border-2"
          >
            <LinkIcon size={11} />
          </span>
        </div>
        <div className="min-w-0 flex-1">
          <p className="m-0 text-sm leading-snug text-ink">
            <strong className="font-semibold">{item.toUser.displayName}</strong>{' '}
            <span className="text-muted">@{item.toUser.username}</span>
          </p>
          <p className="mt-1 mb-0 text-xs text-muted">{subtitle}</p>
        </div>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-2 sm:justify-end">
        <span className="inline-flex items-center rounded-full bg-warning-soft px-2.5 py-0.5 text-xs font-medium text-warning">
          {sent.pendingBadge}
        </span>
        <Button
          variant="secondary"
          size="sm"
          disabled={isBusy}
          onClick={() => onCancelClick(item)}
          className="min-h-8 px-3.5 text-xs"
        >
          {sent.cancelAction}
        </Button>
      </div>
    </li>
  )
}
