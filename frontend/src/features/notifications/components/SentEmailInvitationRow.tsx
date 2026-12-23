'use client'

import { Button } from '@/components/atoms/Button'
import { MailIcon } from '@/components/atoms/icons'
import { formatRelativeTime } from '@/lib/format-date'
import { notificationsCopy } from '@/features/notifications/copy'
import { formatResendUnlock } from '@/features/notifications/hooks/useSentInvitations'
import type { SentEmailInvitationItem } from '@/features/notifications/types'

type SentEmailInvitationRowProps = {
  item: SentEmailInvitationItem
  isBusy: boolean
  isResending: boolean
  onResendClick: (item: SentEmailInvitationItem) => void
  onDismissClick: (item: SentEmailInvitationItem) => void
}

export function SentEmailInvitationRow({
  item,
  isBusy,
  isResending,
  onResendClick,
  onDismissClick,
}: SentEmailInvitationRowProps) {
  const { sent } = notificationsCopy
  const relativeTime = formatRelativeTime(item.createdAt)
  const nickname = item.person?.nickname?.trim() ?? ''
  const subtitle =
    nickname !== ''
      ? sent.emailInvitationSubtitle(nickname, relativeTime)
      : sent.emailInvitationSubtitleFallback(relativeTime)
  const resendDisabled = item.canResendAt !== null || isBusy

  return (
    <li className="flex flex-col gap-3 rounded-2xl border border-line-soft bg-surface p-4 sm:flex-row sm:items-center sm:justify-between">
      <div className="flex min-w-0 items-start gap-3">
        <span
          aria-hidden="true"
          className="mt-0.5 inline-flex size-10 flex-none items-center justify-center rounded-full bg-primary-soft text-primary"
        >
          <MailIcon size={18} />
        </span>
        <div className="min-w-0 flex-1">
          <p className="m-0 text-sm font-semibold leading-snug text-ink">
            {item.emailHint ?? sent.emailFallbackLabel}
          </p>
          <p className="mt-1 mb-0 text-xs text-muted">{subtitle}</p>
          {item.canResendAt !== null ? (
            <p className="mt-1 mb-0 text-xs text-muted">{formatResendUnlock(item.canResendAt)}</p>
          ) : null}
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-2 sm:justify-end">
        <Button
          variant="secondary"
          size="sm"
          disabled={resendDisabled}
          loading={isResending}
          onClick={() => onResendClick(item)}
          className="min-h-8 flex-1 px-3.5 text-xs sm:flex-none"
        >
          {sent.resendAction}
        </Button>
        <Button
          variant="ghost"
          size="sm"
          disabled={isBusy}
          onClick={() => onDismissClick(item)}
          className="min-h-8 flex-1 px-3 text-xs sm:flex-none"
        >
          {sent.cancelAction}
        </Button>
      </div>
    </li>
  )
}
