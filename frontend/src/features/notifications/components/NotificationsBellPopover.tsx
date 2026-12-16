'use client'

import NextLink from 'next/link'
import { useCallback, useEffect, useReducer, useRef } from 'react'
import { Button } from '@/components/atoms/Button'
import { IconButton } from '@/components/atoms/IconButton'
import { BellIcon } from '@/components/atoms/icons'
import { useDismissibleLayer, type DismissReason } from '@/hooks/useDismissibleLayer'
import { routes } from '@/lib/routes'
import {
  listNotificationsAction,
  markAllNotificationsReadAction,
} from '@/features/notifications/actions'
import { NotificationRow } from '@/features/notifications/components/NotificationRow'
import { notificationsCopy } from '@/features/notifications/copy'
import {
  INITIAL_POPOVER_STATE,
  notificationsPopoverReducer,
} from '@/features/notifications/hooks/notificationsPopover.reducer'
import { useNotificationActions } from '@/features/notifications/hooks/useNotificationActions'
import { useNotifications } from '@/providers/NotificationsProvider'
import { useToast } from '@/providers/ToastProvider'

export function NotificationsBellPopover() {
  const toast = useToast()
  const { unreadCount, revision, setUnreadCount, notifyChanged } = useNotifications()
  const { bell, header, states, toasts } = notificationsCopy

  const [state, dispatch] = useReducer(notificationsPopoverReducer, INITIAL_POPOVER_STATE)
  const containerRef = useRef<HTMLDivElement | null>(null)
  const triggerRef = useRef<HTMLButtonElement | null>(null)

  const loadLatest = useCallback(async () => {
    dispatch({ type: 'load_start' })
    try {
      const result = await listNotificationsAction({ filter: 'all', limit: 5 })
      if (!result.ok) {
        dispatch({ type: 'load_error' })
        return
      }
      dispatch({ type: 'load_success', items: result.data.items })
      setUnreadCount(result.data.counts.unread)
    } catch {
      dispatch({ type: 'load_error' })
    }
  }, [setUnreadCount])

  useEffect(() => {
    if (!state.open) {
      return
    }
    void loadLatest()
  }, [state.open, revision, loadLatest])

  const handleDismiss = useCallback((reason: DismissReason) => {
    dispatch({ type: 'close' })
    if (reason === 'escape') {
      triggerRef.current?.focus()
    }
  }, [])

  useDismissibleLayer(containerRef, state.open, handleDismiss)

  const {
    handleSelect,
    handleAcceptRequest,
    handleDeclineRequest,
    handleAcceptFamilyInvitation,
    handleDeclineFamilyInvitation,
  } = useNotificationActions({
    onMarkReadOptimistic: (item, readAt) => dispatch({ type: 'mark_read', id: item.id, readAt }),
    onBeforeNavigate: () => dispatch({ type: 'close' }),
    onDeclined: (linkRequestId, readAt) =>
      dispatch({ type: 'mark_declined', linkRequestId, readAt }),
    onFamilyResolved: (invitationId, status, readAt) =>
      dispatch({ type: 'mark_family_resolved', invitationId, status, readAt }),
    onDeclineFailed: loadLatest,
  })

  async function handleMarkAllRead() {
    dispatch({ type: 'mark_all_read', readAt: new Date().toISOString() })
    setUnreadCount(0)
    try {
      const result = await markAllNotificationsReadAction()
      if (!result.ok) {
        toast.error(result.error.message)
        await loadLatest()
        return
      }
      notifyChanged()
    } catch {
      toast.error(toasts.actionError)
    }
  }

  return (
    <div ref={containerRef} className="relative">
      <IconButton
        ref={triggerRef}
        aria-expanded={state.open}
        aria-label={bell.label(unreadCount)}
        title={bell.label(unreadCount)}
        active={state.open}
        onClick={() => dispatch({ type: state.open ? 'close' : 'open' })}
        className="relative"
      >
        <BellIcon size={19} />
        {unreadCount > 0 ? (
          <span className="absolute -top-0.5 -right-0.5 inline-flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-primary px-1 text-[10px] leading-none font-bold text-on-primary">
            {bell.badge(unreadCount)}
          </span>
        ) : null}
      </IconButton>

      {state.open ? (
        <div
          role="dialog"
          aria-label={header.title}
          className="absolute top-0 left-full z-50 ml-5 flex w-96 max-w-[calc(100vw-6rem)] flex-col rounded-card border border-line-soft bg-surface p-4 shadow-memo"
        >
          <div className="mb-3 flex items-center justify-between gap-2">
            <h2 className="m-0 text-base font-semibold text-ink">{header.title}</h2>
            {unreadCount > 0 ? (
              <Button
                variant="ghost"
                size="sm"
                onClick={() => void handleMarkAllRead()}
                className="min-h-0 px-1 py-0.5 text-xs"
              >
                {header.markAllRead}
              </Button>
            ) : null}
          </div>

          {state.loading && state.items.length === 0 ? (
            <div className="flex flex-col gap-2.5 py-2" role="status" aria-label={states.loading}>
              {[0, 1, 2].map((index) => (
                <div key={index} className="h-16 animate-pulse rounded-2xl bg-canvas" />
              ))}
            </div>
          ) : state.hasError ? (
            <div className="flex flex-col items-center gap-2 py-6 text-center">
              <p className="m-0 text-sm font-medium text-ink">{states.errorTitle}</p>
              <Button size="sm" variant="secondary" onClick={() => void loadLatest()}>
                {states.retry}
              </Button>
            </div>
          ) : state.items.length === 0 ? (
            <div className="flex flex-col items-center gap-2 py-7 text-center">
              <span className="inline-flex size-10 items-center justify-center rounded-full bg-primary-soft text-primary">
                <BellIcon size={18} />
              </span>
              <p className="m-0 text-sm font-semibold text-ink">{states.popoverEmptyTitle}</p>
              <p className="m-0 text-xs text-muted">{states.popoverEmptyText}</p>
            </div>
          ) : (
            <ul className="m-0 flex max-h-[60vh] list-none flex-col gap-2 overflow-y-auto p-0">
              {state.items.map((item) => (
                <NotificationRow
                  key={item.id}
                  item={item}
                  compact
                  onSelect={handleSelect}
                  onAcceptRequest={handleAcceptRequest}
                  onDeclineRequest={handleDeclineRequest}
                  onAcceptFamilyInvitation={handleAcceptFamilyInvitation}
                  onDeclineFamilyInvitation={handleDeclineFamilyInvitation}
                />
              ))}
            </ul>
          )}

          <div className="mt-3 border-t border-divider-soft pt-3 text-center">
            <NextLink
              href={routes.notifications}
              onClick={() => dispatch({ type: 'close' })}
              className="inline-block rounded-sm text-xs font-semibold text-primary transition-colors hover:text-primary-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
            >
              {header.viewAll}
            </NextLink>
          </div>
        </div>
      ) : null}
    </div>
  )
}
