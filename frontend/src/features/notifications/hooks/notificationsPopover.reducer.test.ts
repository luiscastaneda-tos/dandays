import { describe, expect, it } from 'vitest'
import {
  INITIAL_POPOVER_STATE,
  notificationsPopoverReducer,
} from '@/features/notifications/hooks/notificationsPopover.reducer'
import type { NotificationItem } from '@/features/notifications/types'

const UNREAD_ITEM: NotificationItem = {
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
}

describe('notificationsPopoverReducer', () => {
  it('empties the unread-only list after marking everything as read', () => {
    const loaded = notificationsPopoverReducer(INITIAL_POPOVER_STATE, {
      type: 'load_success',
      items: [UNREAD_ITEM],
    })
    expect(loaded.items).toHaveLength(1)

    const cleared = notificationsPopoverReducer(loaded, { type: 'clear_unread' })
    expect(cleared.items).toEqual([])
  })

  it('keeps a notification visible after reading it so inline results stay on screen', () => {
    const loaded = notificationsPopoverReducer(INITIAL_POPOVER_STATE, {
      type: 'load_success',
      items: [UNREAD_ITEM],
    })
    const read = notificationsPopoverReducer(loaded, {
      type: 'mark_read',
      id: 'n-1',
      readAt: '2026-12-19T10:00:00.000Z',
    })
    expect(read.items).toHaveLength(1)
    expect(read.items[0]?.readAt).toBe('2026-12-19T10:00:00.000Z')
  })
})
