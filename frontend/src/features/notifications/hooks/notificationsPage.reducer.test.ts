import { describe, expect, it } from 'vitest'
import {
  createInitialNotificationsState,
  notificationsPageReducer,
} from '@/features/notifications/hooks/notificationsPage.reducer'
import type { NotificationsListData } from '@/features/notifications/types'

const SAMPLE_LIST: NotificationsListData = {
  items: [
    {
      id: 'n-1',
      type: 'invitation_received',
      createdAt: '2026-12-14T14:00:00.000Z',
      readAt: null,
      actor: {
        userId: 'u-1',
        displayName: 'Diego Martínez',
        username: 'diegomtz',
        avatarUrl: null,
      },
      target: {
        kind: 'link_request',
        linkRequestId: 'lr-1',
        status: 'pending',
        theirLabel: 'Hermana',
      },
    },
  ],
  nextCursor: null,
  counts: { unread: 1, pendingRequests: 1, sent: 2 },
}

describe('notificationsPageReducer', () => {
  it('marks a single notification as read and decrements unread count', () => {
    const initial = createInitialNotificationsState(SAMPLE_LIST)
    const next = notificationsPageReducer(initial, {
      type: 'mark_read',
      id: 'n-1',
      readAt: '2026-12-14T14:05:00.000Z',
    })

    expect(next.items[0]?.readAt).toBe('2026-12-14T14:05:00.000Z')
    expect(next.counts.unread).toBe(0)
  })

  it('marks a link request as declined and updates both unread and pending counts', () => {
    const initial = createInitialNotificationsState(SAMPLE_LIST)
    const next = notificationsPageReducer(initial, {
      type: 'mark_declined',
      linkRequestId: 'lr-1',
      readAt: '2026-12-14T14:05:00.000Z',
    })

    expect(next.items[0]?.readAt).toBe('2026-12-14T14:05:00.000Z')
    expect(next.items[0]?.target.kind === 'link_request' && next.items[0].target.status).toBe(
      'declined',
    )
    expect(next.counts).toEqual({ unread: 0, pendingRequests: 0, sent: 2 })
  })

  it('decrements sent count without going below zero', () => {
    const initial = createInitialNotificationsState(SAMPLE_LIST)
    const once = notificationsPageReducer(initial, { type: 'decrement_sent' })
    expect(once.counts.sent).toBe(1)

    const twice = notificationsPageReducer(once, { type: 'decrement_sent' })
    const thrice = notificationsPageReducer(twice, { type: 'decrement_sent' })
    expect(thrice.counts.sent).toBe(0)
  })
})
