'use client'

import { useState } from 'react'
import { Avatar } from '@/components/atoms/Avatar'
import { avatarToneFor } from '@/components/atoms/avatar-tone'
import { Button } from '@/components/atoms/Button'
import { UnstyledButton } from '@/components/atoms/UnstyledButton'
import { formatRelativeTime } from '@/lib/format-date'
import { initialsOf } from '@/lib/initials'
import { notificationsCopy } from '@/features/notifications/copy'
import { describeAddedMedia } from '@/features/notifications/media-summary'
import type { NotificationItem } from '@/features/notifications/types'

type NotificationRowProps = {
  item: NotificationItem
  compact?: boolean
  onSelect: (item: NotificationItem) => void
  onAcceptRequest: (item: NotificationItem, linkRequestId: string) => void
  onDeclineRequest: (linkRequestId: string) => Promise<void>
}

function buildBodyText(item: NotificationItem): string {
  const { items } = notificationsCopy
  switch (item.target.kind) {
    case 'link_request':
      return item.target.theirLabel !== null
        ? items.invitationReceivedWithLabel(item.target.theirLabel)
        : items.invitationReceivedPlain
    case 'person':
      return item.target.personDisplayName !== null
        ? items.invitationAcceptedWithName(item.target.personDisplayName)
        : items.invitationAcceptedPlain
    case 'folder':
      return items.folderSharedWithName(item.target.folderName)
    case 'memory':
      switch (item.type) {
        case 'memory_collaboration_invited':
          return items.memoryCollabWithTitle(item.target.memoryTitle)
        case 'memory_shared':
        case 'invitation_received':
        case 'invitation_accepted':
        case 'folder_shared':
        case 'memory_media_added':
          return items.memorySharedWithTitle(item.target.memoryTitle)
      }
    case 'memory_media':
      return items.mediaAddedWithTitle(describeAddedMedia(item.target), item.target.memoryTitle)
    case 'unavailable':
      return items.targetUnavailable
  }
}

function resolvedStatusLabel(status: 'accepted' | 'declined' | 'canceled'): string {
  const { items } = notificationsCopy
  switch (status) {
    case 'accepted':
      return items.statusAccepted
    case 'declined':
      return items.statusDeclined
    case 'canceled':
      return items.statusCanceled
  }
}

export function NotificationRow({
  item,
  compact = false,
  onSelect,
  onAcceptRequest,
  onDeclineRequest,
}: NotificationRowProps) {
  const { items } = notificationsCopy
  const [confirmingDecline, setConfirmingDecline] = useState(false)
  const [declining, setDeclining] = useState(false)

  const actorName = item.actor?.displayName ?? items.someone
  const actorToneKey = item.actor?.userId ?? item.id
  const isUnread = item.readAt === null
  const relativeTime = formatRelativeTime(item.createdAt)

  async function handleConfirmDecline() {
    if (item.target.kind !== 'link_request' || declining) {
      return
    }
    setDeclining(true)
    try {
      await onDeclineRequest(item.target.linkRequestId)
    } finally {
      setDeclining(false)
      setConfirmingDecline(false)
    }
  }

  return (
    <li
      className={`rounded-2xl border transition-colors ${
        isUnread
          ? 'border-primary/20 bg-primary-soft/55'
          : 'border-line-soft bg-surface hover:bg-surface-hover/60'
      } ${compact ? 'p-3' : 'p-4'}`}
    >
      <div className="flex items-start gap-3">
        <UnstyledButton
          onClick={() => onSelect(item)}
          className="flex min-w-0 flex-1 items-start gap-3 text-left"
        >
          <Avatar
            src={item.actor?.avatarUrl ?? null}
            alt={actorName}
            initials={initialsOf(actorName)}
            size={compact ? 'xs' : 'sm'}
            tone={avatarToneFor(actorToneKey)}
            className="mt-0.5 flex-none"
          />
          <div className="min-w-0 flex-1">
            <p
              className={`m-0 text-sm leading-snug text-ink ${
                isUnread ? 'font-medium' : 'font-normal'
              }`}
            >
              <strong className="font-semibold">{actorName}</strong>
              {buildBodyText(item)}
            </p>
            <p className="mt-1 mb-0 text-xs text-muted">{relativeTime}</p>
          </div>
        </UnstyledButton>
        {isUnread ? (
          <span aria-hidden="true" className="mt-1.5 size-2 flex-none rounded-full bg-primary" />
        ) : null}
      </div>

      {item.target.kind === 'link_request' ? (
        <div className={`mt-2.5 flex flex-wrap items-center gap-2 ${compact ? 'pl-10' : 'pl-13'}`}>
          {item.target.status === 'pending' ? (
            confirmingDecline ? (
              <div className="flex items-center gap-2 text-xs text-ink-soft">
                <span>{items.declineConfirmPrompt}</span>
                <Button
                  size="sm"
                  variant="danger-ghost"
                  disabled={declining}
                  onClick={() => void handleConfirmDecline()}
                  className="min-h-8 px-2.5 text-xs"
                >
                  {items.declineConfirmYes}
                </Button>
                <Button
                  size="sm"
                  variant="ghost"
                  disabled={declining}
                  onClick={() => setConfirmingDecline(false)}
                  className="min-h-8 px-2.5 text-xs"
                >
                  {items.declineConfirmNo}
                </Button>
              </div>
            ) : (
              <>
                <Button
                  size="sm"
                  onClick={() =>
                    onAcceptRequest(
                      item,
                      item.target.kind === 'link_request' ? item.target.linkRequestId : '',
                    )
                  }
                  className="min-h-8 px-3.5 text-xs"
                >
                  {items.accept}
                </Button>
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() => setConfirmingDecline(true)}
                  className="min-h-8 px-3.5 text-xs"
                >
                  {items.decline}
                </Button>
              </>
            )
          ) : (
            <span className="inline-flex rounded-full bg-canvas px-2.5 py-0.5 text-xs font-medium text-muted">
              {resolvedStatusLabel(item.target.status)}
            </span>
          )}
        </div>
      ) : null}
    </li>
  )
}
