'use client'

import type { ReactNode } from 'react'
import { useState } from 'react'
import { Avatar } from '@/components/atoms/Avatar'
import { avatarToneFor } from '@/components/atoms/avatar-tone'
import { Button } from '@/components/atoms/Button'
import { AlertIcon, CheckIcon, ClockIcon, CreditCardIcon } from '@/components/atoms/icons'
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
  onAcceptFamilyInvitation?: (item: NotificationItem, invitationId: string) => Promise<void>
  onDeclineFamilyInvitation?: (item: NotificationItem, invitationId: string) => Promise<void>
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
        case 'memory_commented':
        case 'memory_liked':
        case 'family_invitation_received':
        case 'family_invitation_accepted':
        case 'family_member_removed':
        case 'family_member_left':
        case 'subscription_payment_failed':
        case 'subscription_started':
        case 'subscription_cancel_scheduled':
        case 'subscription_ended':
          return items.memorySharedWithTitle(item.target.memoryTitle)
      }
    case 'memory_media':
      return items.mediaAddedWithTitle(describeAddedMedia(item.target), item.target.memoryTitle)
    case 'memory_activity': {
      const { memoryTitle, mediaKind, reactionKind, actorsCount } = item.target
      switch (item.type) {
        case 'memory_commented': {
          const mediaLabel = mediaKind === null ? null : items.activityMediaLabel[mediaKind]
          return mediaLabel === null
            ? items.commentedMemory(memoryTitle)
            : items.commentedMedia(mediaLabel, memoryTitle)
        }
        case 'memory_liked':
        case 'invitation_received':
        case 'invitation_accepted':
        case 'folder_shared':
        case 'memory_shared':
        case 'memory_collaboration_invited':
        case 'memory_media_added':
        case 'family_invitation_received':
        case 'family_invitation_accepted':
        case 'family_member_removed':
        case 'family_member_left':
        case 'subscription_payment_failed':
        case 'subscription_started':
        case 'subscription_cancel_scheduled':
        case 'subscription_ended': {
          const count = actorsCount ?? 1
          if ((reactionKind === null || reactionKind === undefined) && count <= 1) {
            const mediaLabel = mediaKind === null ? null : items.activityMediaLabel[mediaKind]
            return mediaLabel === null
              ? items.likedMemory(memoryTitle)
              : items.likedMedia(mediaLabel, memoryTitle)
          }
          const emoji =
            reactionKind === null || reactionKind === undefined
              ? items.reactionEmojis.like
              : items.reactionEmojis[reactionKind]
          const reactedMediaLabel = mediaKind === null ? null : items.reactionMediaLabel[mediaKind]
          if (count > 1) {
            const others = count - 1
            return reactedMediaLabel === null
              ? items.reactedGroupedMemory(others, emoji, memoryTitle)
              : items.reactedGroupedMedia(others, emoji, reactedMediaLabel, memoryTitle)
          }
          return reactedMediaLabel === null
            ? items.reactedSingleMemory(emoji, memoryTitle)
            : items.reactedSingleMedia(emoji, reactedMediaLabel, memoryTitle)
        }
      }
    }
    case 'family_invitation':
      return items.familyInvitationReceived(item.target.planName)
    case 'membership':
      switch (item.type) {
        case 'family_invitation_accepted':
          return items.familyInvitationAccepted
        case 'family_member_left':
          return items.familyMemberLeft
        case 'family_member_removed':
        case 'invitation_received':
        case 'invitation_accepted':
        case 'folder_shared':
        case 'memory_shared':
        case 'memory_collaboration_invited':
        case 'memory_media_added':
        case 'memory_commented':
        case 'memory_liked':
        case 'family_invitation_received':
        case 'subscription_payment_failed':
        case 'subscription_started':
        case 'subscription_cancel_scheduled':
        case 'subscription_ended':
          return items.familyMemberRemoved
      }
    case 'billing':
      switch (item.type) {
        case 'subscription_started':
          return items.billingSubscriptionStarted(item.target.planName)
        case 'subscription_cancel_scheduled':
          return items.billingSubscriptionCancelScheduled(item.target.planName)
        case 'subscription_ended':
          return items.billingSubscriptionEnded(item.target.planName)
        case 'subscription_payment_failed':
        case 'invitation_received':
        case 'invitation_accepted':
        case 'folder_shared':
        case 'memory_shared':
        case 'memory_collaboration_invited':
        case 'memory_media_added':
        case 'memory_commented':
        case 'memory_liked':
        case 'family_invitation_received':
        case 'family_invitation_accepted':
        case 'family_member_removed':
        case 'family_member_left':
          return items.billingPaymentFailed(item.target.planName)
      }
    case 'unavailable':
      return items.targetUnavailable
  }
}

function billingBadgeFor(
  type: NotificationItem['type'],
  compact: boolean,
): { toneClass: string; icon: ReactNode } {
  const iconSize = compact ? 15 : 18
  switch (type) {
    case 'subscription_started':
      return {
        toneClass: 'bg-success-soft text-success',
        icon: <CheckIcon size={iconSize} />,
      }
    case 'subscription_cancel_scheduled':
      return {
        toneClass: 'bg-warning-soft text-warning',
        icon: <ClockIcon size={iconSize} />,
      }
    case 'subscription_ended':
      return {
        toneClass: 'bg-surface-hover text-ink-soft',
        icon: <CreditCardIcon size={iconSize} />,
      }
    case 'subscription_payment_failed':
    case 'invitation_received':
    case 'invitation_accepted':
    case 'folder_shared':
    case 'memory_shared':
    case 'memory_collaboration_invited':
    case 'memory_media_added':
    case 'memory_commented':
    case 'memory_liked':
    case 'family_invitation_received':
    case 'family_invitation_accepted':
    case 'family_member_removed':
    case 'family_member_left':
      return {
        toneClass: 'bg-danger-soft text-danger',
        icon: <AlertIcon size={iconSize} />,
      }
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

type RowBusyAction = 'none' | 'decline_link' | 'accept_family' | 'decline_family'

export function NotificationRow({
  item,
  compact = false,
  onSelect,
  onAcceptRequest,
  onDeclineRequest,
  onAcceptFamilyInvitation,
  onDeclineFamilyInvitation,
}: NotificationRowProps) {
  const { items } = notificationsCopy
  const [confirmingDecline, setConfirmingDecline] = useState(false)
  const [busyAction, setBusyAction] = useState<RowBusyAction>('none')

  const isSystemBilling = item.target.kind === 'billing'
  const billingBadge = isSystemBilling ? billingBadgeFor(item.type, compact) : null
  const actorName = item.actor?.displayName ?? items.someone
  const actorToneKey = item.actor?.userId ?? item.id
  const isUnread = item.readAt === null
  const relativeTime = formatRelativeTime(item.createdAt)
  const isBusy = busyAction !== 'none'

  async function handleConfirmDecline() {
    if (item.target.kind !== 'link_request' || isBusy) {
      return
    }
    setBusyAction('decline_link')
    try {
      await onDeclineRequest(item.target.linkRequestId)
    } finally {
      setBusyAction('none')
      setConfirmingDecline(false)
    }
  }

  async function handleFamilyDecision(action: 'accept_family' | 'decline_family') {
    if (item.target.kind !== 'family_invitation' || isBusy) {
      return
    }
    const handler =
      action === 'accept_family' ? onAcceptFamilyInvitation : onDeclineFamilyInvitation
    if (handler === undefined) {
      onSelect(item)
      return
    }
    setBusyAction(action)
    try {
      await handler(item, item.target.invitationId)
    } finally {
      setBusyAction('none')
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
          {billingBadge !== null ? (
            <span
              aria-hidden="true"
              className={`mt-0.5 inline-flex flex-none items-center justify-center rounded-full ${billingBadge.toneClass} ${
                compact ? 'size-8' : 'size-10'
              }`}
            >
              {billingBadge.icon}
            </span>
          ) : (
            <Avatar
              src={item.actor?.avatarUrl ?? null}
              alt={actorName}
              initials={initialsOf(actorName)}
              size={compact ? 'xs' : 'sm'}
              tone={avatarToneFor(actorToneKey)}
              className="mt-0.5 flex-none"
            />
          )}
          <div className="min-w-0 flex-1">
            <p
              className={`m-0 text-sm leading-snug text-ink ${
                isUnread ? 'font-medium' : 'font-normal'
              }`}
            >
              {isSystemBilling ? null : <strong className="font-semibold">{actorName}</strong>}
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
                  disabled={isBusy}
                  onClick={() => void handleConfirmDecline()}
                  className="min-h-8 px-2.5 text-xs"
                >
                  {items.declineConfirmYes}
                </Button>
                <Button
                  size="sm"
                  variant="ghost"
                  disabled={isBusy}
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
            <span className="inline-flex items-center rounded-full bg-canvas px-2.5 py-0.5 text-xs font-medium text-muted">
              {resolvedStatusLabel(item.target.status)}
            </span>
          )}
        </div>
      ) : null}

      {item.target.kind === 'family_invitation' ? (
        <div className={`mt-2.5 flex flex-wrap items-center gap-2 ${compact ? 'pl-10' : 'pl-13'}`}>
          {item.target.status === 'pending' ? (
            <>
              <Button
                size="sm"
                loading={busyAction === 'accept_family'}
                disabled={isBusy}
                onClick={() => void handleFamilyDecision('accept_family')}
                className="min-h-8 px-3.5 text-xs"
              >
                {items.accept}
              </Button>
              <Button
                size="sm"
                variant="secondary"
                loading={busyAction === 'decline_family'}
                disabled={isBusy}
                onClick={() => void handleFamilyDecision('decline_family')}
                className="min-h-8 px-3.5 text-xs"
              >
                {items.decline}
              </Button>
            </>
          ) : (
            <span className="inline-flex items-center rounded-full bg-canvas px-2.5 py-0.5 text-xs font-medium text-muted">
              {resolvedStatusLabel(item.target.status)}
            </span>
          )}
        </div>
      ) : null}
    </li>
  )
}
