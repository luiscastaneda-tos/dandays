'use client'

import { useRouter } from 'next/navigation'
import { callServerAction } from '@/lib/action-result'
import {
  acceptFamilyInvitationFromNotificationAction,
  declineFamilyInvitationFromNotificationAction,
  declineLinkRequestFromNotificationAction,
  markNotificationReadAction,
} from '@/features/notifications/actions'
import { notificationsCopy } from '@/features/notifications/copy'
import { notificationDestination } from '@/features/notifications/navigation'
import type { NotificationItem } from '@/features/notifications/types'
import { useLinkRequestModal } from '@/providers/LinkRequestModalProvider'
import { useNotifications } from '@/providers/NotificationsProvider'
import { useToast } from '@/providers/ToastProvider'

type UseNotificationActionsOptions = {
  isAlreadyRead?: (item: NotificationItem) => boolean
  onMarkReadOptimistic: (item: NotificationItem, readAt: string) => void
  onBeforeNavigate?: () => void
  onDeclined?: (linkRequestId: string, readAt: string) => void
  onFamilyResolved?: (invitationId: string, status: 'accepted' | 'declined', readAt: string) => void
  onDeclineFailed?: () => Promise<void>
}

export function useNotificationActions(options: UseNotificationActionsOptions) {
  const router = useRouter()
  const toast = useToast()
  const { decrementUnread, notifyChanged } = useNotifications()
  const { openLinkRequest } = useLinkRequestModal()
  const { toasts } = notificationsCopy

  function markRead(item: NotificationItem) {
    if (item.readAt !== null || options.isAlreadyRead?.(item) === true) {
      return
    }
    options.onMarkReadOptimistic(item, new Date().toISOString())
    decrementUnread(1)
    void markNotificationReadAction(item.id)
  }

  function handleSelect(item: NotificationItem) {
    markRead(item)
    const destination = notificationDestination(item)
    if (destination.kind === 'link_request') {
      options.onBeforeNavigate?.()
      openLinkRequest(destination.linkRequestId)
      return
    }
    if (destination.kind === 'page') {
      options.onBeforeNavigate?.()
      router.push(destination.href)
    }
  }

  function handleAcceptRequest(item: NotificationItem, linkRequestId: string) {
    markRead(item)
    options.onBeforeNavigate?.()
    openLinkRequest(linkRequestId)
  }

  async function handleDeclineRequest(linkRequestId: string) {
    const result = await callServerAction(
      () => declineLinkRequestFromNotificationAction(linkRequestId),
      toasts.actionError,
    )
    if (!result.ok) {
      toast.error(result.error.message)
      if (options.onDeclineFailed !== undefined) {
        await options.onDeclineFailed()
      }
      return
    }
    options.onDeclined?.(linkRequestId, new Date().toISOString())
    toast.success(toasts.declined)
    notifyChanged()
  }

  async function handleAcceptFamilyInvitation(item: NotificationItem, invitationId: string) {
    markRead(item)
    const result = await callServerAction(
      () => acceptFamilyInvitationFromNotificationAction(invitationId),
      toasts.actionError,
    )
    if (!result.ok) {
      toast.error(result.error.message)
      if (options.onDeclineFailed !== undefined) {
        await options.onDeclineFailed()
      }
      return
    }
    options.onFamilyResolved?.(invitationId, 'accepted', new Date().toISOString())
    toast.success(toasts.familyAccepted)
    notifyChanged()
    router.refresh()
  }

  async function handleDeclineFamilyInvitation(item: NotificationItem, invitationId: string) {
    markRead(item)
    const result = await callServerAction(
      () => declineFamilyInvitationFromNotificationAction(invitationId),
      toasts.actionError,
    )
    if (!result.ok) {
      toast.error(result.error.message)
      if (options.onDeclineFailed !== undefined) {
        await options.onDeclineFailed()
      }
      return
    }
    options.onFamilyResolved?.(invitationId, 'declined', new Date().toISOString())
    toast.success(toasts.familyDeclined)
    notifyChanged()
  }

  return {
    handleSelect,
    handleAcceptRequest,
    handleDeclineRequest,
    handleAcceptFamilyInvitation,
    handleDeclineFamilyInvitation,
  }
}
