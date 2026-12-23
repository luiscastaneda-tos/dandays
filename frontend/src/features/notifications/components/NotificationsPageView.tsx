'use client'

import { useRouter } from 'next/navigation'
import { useCallback, useEffect, useReducer, useState } from 'react'
import { Button } from '@/components/atoms/Button'
import { Chip } from '@/components/atoms/Chip'
import { BellIcon } from '@/components/atoms/icons'
import { recencyGroupOf, type RecencyGroup } from '@/lib/format-date'
import { routes } from '@/lib/routes'
import {
  listNotificationsAction,
  markAllNotificationsReadAction,
} from '@/features/notifications/actions'
import { NotificationRow } from '@/features/notifications/components/NotificationRow'
import { SentInvitationsPanel } from '@/features/notifications/components/SentInvitationsPanel'
import { notificationsCopy } from '@/features/notifications/copy'
import {
  createInitialNotificationsState,
  notificationsPageReducer,
} from '@/features/notifications/hooks/notificationsPage.reducer'
import { useNotificationActions } from '@/features/notifications/hooks/useNotificationActions'
import {
  urlFilterToApiParam,
  type NotificationItem,
  type NotificationsListData,
  type NotificationUrlFilter,
  type SentInvitationsData,
} from '@/features/notifications/types'
import { useNotifications } from '@/providers/NotificationsProvider'
import { useToast } from '@/providers/ToastProvider'

type NotificationsPageViewProps = {
  filter: NotificationUrlFilter
  initialData: NotificationsListData | null
  initialSentData?: SentInvitationsData | null
}

const GROUP_ORDER: readonly RecencyGroup[] = ['today', 'this_week', 'earlier']

function groupByDate(items: readonly NotificationItem[]): {
  group: RecencyGroup
  entries: NotificationItem[]
}[] {
  const buckets = new Map<RecencyGroup, NotificationItem[]>([
    ['today', []],
    ['this_week', []],
    ['earlier', []],
  ])
  for (const item of items) {
    const group = recencyGroupOf(item.createdAt)
    buckets.get(group)?.push(item)
  }
  return GROUP_ORDER.flatMap((group) => {
    const entries = buckets.get(group) ?? []
    return entries.length > 0 ? [{ group, entries }] : []
  })
}

export function NotificationsPageView({
  filter,
  initialData,
  initialSentData,
}: NotificationsPageViewProps) {
  const router = useRouter()
  const toast = useToast()
  const { revision, setUnreadCount } = useNotifications()
  const { header, filters, groups, items: itemCopy, states, toasts } = notificationsCopy

  const [state, dispatch] = useReducer(
    notificationsPageReducer,
    initialData,
    createInitialNotificationsState,
  )
  const [mountedRevision] = useState(revision)
  const initialUnread = initialData?.counts.unread ?? null

  useEffect(() => {
    if (initialUnread !== null) {
      setUnreadCount(initialUnread)
    }
  }, [initialUnread, setUnreadCount])

  const reloadList = useCallback(async () => {
    if (filter === 'enviadas') {
      try {
        const result = await listNotificationsAction({ filter: 'all', limit: 1 })
        if (result.ok) {
          dispatch({ type: 'sync', data: result.data })
          setUnreadCount(result.data.counts.unread)
        }
      } catch {
        return
      }
      return
    }
    dispatch({ type: 'reload_start' })
    try {
      const result = await listNotificationsAction({ filter: urlFilterToApiParam(filter) })
      if (!result.ok) {
        dispatch({ type: 'reload_error' })
        return
      }
      dispatch({ type: 'reload_success', data: result.data })
      setUnreadCount(result.data.counts.unread)
    } catch {
      dispatch({ type: 'reload_error' })
    }
  }, [filter, setUnreadCount])

  useEffect(() => {
    if (revision <= mountedRevision) {
      return
    }
    void reloadList()
  }, [revision, mountedRevision, reloadList])

  const {
    handleSelect,
    handleAcceptRequest,
    handleDeclineRequest,
    handleAcceptFamilyInvitation,
    handleDeclineFamilyInvitation,
  } = useNotificationActions({
    onMarkReadOptimistic: (item, readAt) => dispatch({ type: 'mark_read', id: item.id, readAt }),
    onDeclined: (linkRequestId, readAt) =>
      dispatch({ type: 'mark_declined', linkRequestId, readAt }),
    onFamilyResolved: (invitationId, status, readAt) =>
      dispatch({ type: 'mark_family_resolved', invitationId, status, readAt }),
    onDeclineFailed: reloadList,
  })

  function changeFilter(nextFilter: NotificationUrlFilter) {
    const href =
      nextFilter === 'todos' ? routes.notifications : `${routes.notifications}?filtro=${nextFilter}`
    router.push(href)
  }

  async function handleMarkAllRead() {
    dispatch({ type: 'mark_all_read', readAt: new Date().toISOString() })
    setUnreadCount(0)
    try {
      const result = await markAllNotificationsReadAction()
      if (!result.ok) {
        toast.error(result.error.message)
        await reloadList()
      }
    } catch {
      toast.error(toasts.actionError)
    }
  }

  async function handleLoadMore() {
    if (filter === 'enviadas' || state.nextCursor === null || state.loadingMore) {
      return
    }
    dispatch({ type: 'load_more_start' })
    try {
      const result = await listNotificationsAction({
        filter: urlFilterToApiParam(filter),
        cursor: state.nextCursor,
      })
      if (!result.ok) {
        toast.error(result.error.message)
        dispatch({ type: 'load_more_done' })
        return
      }
      dispatch({ type: 'load_more_success', data: result.data })
      setUnreadCount(result.data.counts.unread)
    } catch {
      toast.error(toasts.actionError)
      dispatch({ type: 'load_more_done' })
    }
  }

  const grouped = groupByDate(state.items)
  const emptyTitle =
    filter === 'sin-leer'
      ? states.emptyUnreadTitle
      : filter === 'solicitudes'
        ? states.emptyRequestsTitle
        : states.emptyAllTitle
  const emptyText =
    filter === 'sin-leer'
      ? states.emptyUnreadText
      : filter === 'solicitudes'
        ? states.emptyRequestsText
        : states.emptyAllText

  const filterChips: { value: NotificationUrlFilter; label: string }[] = [
    { value: 'todos', label: filters.all },
    { value: 'sin-leer', label: filters.unread(state.counts.unread) },
    { value: 'solicitudes', label: filters.requests(state.counts.pendingRequests) },
    { value: 'enviadas', label: filters.sent(state.counts.sent) },
  ]

  return (
    <div className="flex flex-1 flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="m-0 font-serif text-[32px] leading-[1.1] font-medium tracking-[-0.02em] text-ink md:text-[38px]">
          {header.title}
        </h1>
        {filter !== 'enviadas' && state.counts.unread > 0 ? (
          <Button variant="secondary" size="sm" onClick={() => void handleMarkAllRead()}>
            {header.markAllRead}
          </Button>
        ) : null}
      </div>

      <div
        className="flex items-center gap-2 overflow-x-auto pb-1 sm:flex-wrap sm:overflow-visible sm:pb-0"
        role="tablist"
        aria-label={header.title}
      >
        {filterChips.map((chip) => {
          const active = filter === chip.value
          return (
            <Chip
              key={chip.value}
              role="tab"
              selected={active}
              aria-selected={active}
              onClick={() => changeFilter(chip.value)}
              className="shrink-0 px-4 text-sm"
            >
              {chip.label}
            </Chip>
          )
        })}
      </div>

      {filter === 'enviadas' ? (
        <SentInvitationsPanel
          initialData={initialSentData}
          onSentItemRemoved={() => dispatch({ type: 'decrement_sent' })}
        />
      ) : state.reloading && state.items.length === 0 ? (
        <div className="flex flex-col gap-3" role="status" aria-label={states.loading}>
          {[0, 1, 2].map((index) => (
            <div key={index} className="h-20 animate-pulse rounded-2xl bg-surface" />
          ))}
        </div>
      ) : state.hasError ? (
        <div className="flex flex-col items-center gap-3 rounded-card border border-line-soft bg-surface px-6 py-12 text-center">
          <p className="m-0 text-base font-semibold text-ink">{states.errorTitle}</p>
          <p className="m-0 text-sm text-muted">{states.errorText}</p>
          <Button size="sm" variant="secondary" onClick={() => void reloadList()}>
            {states.retry}
          </Button>
        </div>
      ) : grouped.length === 0 ? (
        <div className="flex flex-col items-center gap-2.5 rounded-card border border-dashed border-line bg-surface/60 px-6 py-14 text-center">
          <span className="inline-flex size-12 items-center justify-center rounded-full bg-primary-soft text-primary">
            <BellIcon size={22} />
          </span>
          <p className="m-0 text-base font-semibold text-ink">{emptyTitle}</p>
          <p className="m-0 max-w-sm text-sm text-muted">{emptyText}</p>
        </div>
      ) : (
        <div className="flex flex-col gap-6">
          {grouped.map(({ group, entries }) => (
            <section key={group} className="flex flex-col gap-2.5">
              <h2 className="m-0 text-xs font-semibold tracking-wide text-muted uppercase">
                {groups[group]}
              </h2>
              <ul className="m-0 flex list-none flex-col gap-2.5 p-0">
                {entries.map((item) => (
                  <NotificationRow
                    key={item.id}
                    item={item}
                    onSelect={handleSelect}
                    onAcceptRequest={handleAcceptRequest}
                    onDeclineRequest={handleDeclineRequest}
                    onAcceptFamilyInvitation={handleAcceptFamilyInvitation}
                    onDeclineFamilyInvitation={handleDeclineFamilyInvitation}
                  />
                ))}
              </ul>
            </section>
          ))}

          {state.nextCursor !== null ? (
            <div className="flex justify-center pt-2">
              <Button
                variant="secondary"
                size="sm"
                disabled={state.loadingMore}
                onClick={() => void handleLoadMore()}
              >
                {itemCopy.loadMore}
              </Button>
            </div>
          ) : null}
        </div>
      )}
    </div>
  )
}
