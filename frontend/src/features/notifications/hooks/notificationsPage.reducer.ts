import type { NotificationItem, NotificationsListData } from '@/features/notifications/types'

export type NotificationsPageState = {
  items: NotificationItem[]
  nextCursor: string | null
  counts: NotificationsListData['counts']
  loadingMore: boolean
  reloading: boolean
  hasError: boolean
}

export type NotificationsPageAction =
  | { type: 'sync'; data: NotificationsListData }
  | { type: 'reload_start' }
  | { type: 'reload_success'; data: NotificationsListData }
  | { type: 'reload_error' }
  | { type: 'load_more_start' }
  | { type: 'load_more_success'; data: NotificationsListData }
  | { type: 'load_more_done' }
  | { type: 'mark_read'; id: string; readAt: string }
  | { type: 'mark_all_read'; readAt: string }
  | { type: 'mark_declined'; linkRequestId: string; readAt: string }
  | {
      type: 'mark_family_resolved'
      invitationId: string
      status: 'accepted' | 'declined'
      readAt: string
    }
  | { type: 'decrement_sent' }
  | { type: 'set_sent_count'; count: number }

export function createInitialNotificationsState(
  initial: NotificationsListData | null,
): NotificationsPageState {
  return {
    items: initial?.items ?? [],
    nextCursor: initial?.nextCursor ?? null,
    counts: initial?.counts ?? { unread: 0, pendingRequests: 0, sent: 0 },
    loadingMore: false,
    reloading: false,
    hasError: initial === null,
  }
}

export function notificationsPageReducer(
  state: NotificationsPageState,
  action: NotificationsPageAction,
): NotificationsPageState {
  switch (action.type) {
    case 'sync':
      return {
        items: action.data.items,
        nextCursor: action.data.nextCursor,
        counts: action.data.counts,
        loadingMore: false,
        reloading: false,
        hasError: false,
      }
    case 'reload_start':
      return { ...state, reloading: true, hasError: false }
    case 'reload_success':
      return {
        items: action.data.items,
        nextCursor: action.data.nextCursor,
        counts: action.data.counts,
        loadingMore: false,
        reloading: false,
        hasError: false,
      }
    case 'reload_error':
      return { ...state, reloading: false, hasError: true }
    case 'load_more_start':
      return { ...state, loadingMore: true }
    case 'load_more_success':
      return {
        ...state,
        items: [...state.items, ...action.data.items],
        nextCursor: action.data.nextCursor,
        counts: action.data.counts,
        loadingMore: false,
      }
    case 'load_more_done':
      return { ...state, loadingMore: false }
    case 'mark_read': {
      const target = state.items.find((item) => item.id === action.id)
      const wasUnread = target?.readAt === null
      return {
        ...state,
        items: state.items.map((item) =>
          item.id === action.id && item.readAt === null ? { ...item, readAt: action.readAt } : item,
        ),
        counts: {
          ...state.counts,
          unread: wasUnread ? Math.max(0, state.counts.unread - 1) : state.counts.unread,
        },
      }
    }
    case 'mark_all_read':
      return {
        ...state,
        items: state.items.map((item) =>
          item.readAt === null ? { ...item, readAt: action.readAt } : item,
        ),
        counts: { ...state.counts, unread: 0 },
      }
    case 'mark_declined': {
      let unreadDec = 0
      const updated = state.items.map((item) => {
        if (
          item.target.kind === 'link_request' &&
          item.target.linkRequestId === action.linkRequestId
        ) {
          if (item.readAt === null) {
            unreadDec += 1
          }
          return {
            ...item,
            readAt: item.readAt ?? action.readAt,
            target: { ...item.target, status: 'declined' as const },
          }
        }
        return item
      })
      return {
        ...state,
        items: updated,
        counts: {
          ...state.counts,
          unread: Math.max(0, state.counts.unread - unreadDec),
          pendingRequests: Math.max(0, state.counts.pendingRequests - 1),
        },
      }
    }
    case 'mark_family_resolved': {
      let unreadDec = 0
      const updated = state.items.map((item) => {
        if (
          item.target.kind === 'family_invitation' &&
          item.target.invitationId === action.invitationId
        ) {
          if (item.readAt === null) {
            unreadDec += 1
          }
          return {
            ...item,
            readAt: item.readAt ?? action.readAt,
            target: { ...item.target, status: action.status },
          }
        }
        return item
      })
      return {
        ...state,
        items: updated,
        counts: {
          ...state.counts,
          unread: Math.max(0, state.counts.unread - unreadDec),
        },
      }
    }
    case 'decrement_sent':
      return {
        ...state,
        counts: {
          ...state.counts,
          sent: Math.max(0, state.counts.sent - 1),
        },
      }
    case 'set_sent_count':
      return {
        ...state,
        counts: {
          ...state.counts,
          sent: Math.max(0, action.count),
        },
      }
  }
}
