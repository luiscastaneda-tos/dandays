import type { NotificationItem } from '@/features/notifications/types'

export type NotificationsPopoverState = {
  open: boolean
  loading: boolean
  hasError: boolean
  items: NotificationItem[]
}

export type NotificationsPopoverAction =
  | { type: 'open' }
  | { type: 'close' }
  | { type: 'load_start' }
  | { type: 'load_success'; items: NotificationItem[] }
  | { type: 'load_error' }
  | { type: 'mark_read'; id: string; readAt: string }
  | { type: 'mark_all_read'; readAt: string }
  | { type: 'mark_declined'; linkRequestId: string; readAt: string }
  | {
      type: 'mark_family_resolved'
      invitationId: string
      status: 'accepted' | 'declined'
      readAt: string
    }

export const INITIAL_POPOVER_STATE: NotificationsPopoverState = {
  open: false,
  loading: false,
  hasError: false,
  items: [],
}

export function notificationsPopoverReducer(
  state: NotificationsPopoverState,
  action: NotificationsPopoverAction,
): NotificationsPopoverState {
  switch (action.type) {
    case 'open':
      return { ...state, open: true }
    case 'close':
      return { ...state, open: false }
    case 'load_start':
      return { ...state, loading: true, hasError: false }
    case 'load_success':
      return { ...state, loading: false, hasError: false, items: action.items }
    case 'load_error':
      return { ...state, loading: false, hasError: true }
    case 'mark_read':
      return {
        ...state,
        items: state.items.map((item) =>
          item.id === action.id && item.readAt === null ? { ...item, readAt: action.readAt } : item,
        ),
      }
    case 'mark_all_read':
      return {
        ...state,
        items: state.items.map((item) =>
          item.readAt === null ? { ...item, readAt: action.readAt } : item,
        ),
      }
    case 'mark_declined':
      return {
        ...state,
        items: state.items.map((item) =>
          item.target.kind === 'link_request' && item.target.linkRequestId === action.linkRequestId
            ? {
                ...item,
                readAt: item.readAt ?? action.readAt,
                target: { ...item.target, status: 'declined' },
              }
            : item,
        ),
      }
    case 'mark_family_resolved':
      return {
        ...state,
        items: state.items.map((item) =>
          item.target.kind === 'family_invitation' &&
          item.target.invitationId === action.invitationId
            ? {
                ...item,
                readAt: item.readAt ?? action.readAt,
                target: { ...item.target, status: action.status },
              }
            : item,
        ),
      }
  }
}
