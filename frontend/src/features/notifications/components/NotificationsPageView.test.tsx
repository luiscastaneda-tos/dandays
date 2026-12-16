import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { success } from '@/lib/action-result'
import { appCopy } from '@/lib/app-copy'
import { notificationsCopy } from '@/features/notifications/copy'
import type { NotificationsListData } from '@/features/notifications/types'
import { LinkRequestModalProvider } from '@/providers/LinkRequestModalProvider'
import { NotificationsProvider, useNotifications } from '@/providers/NotificationsProvider'
import { ToastProvider } from '@/providers/ToastProvider'

const { routerMock, markNotificationReadActionMock } = vi.hoisted(() => ({
  routerMock: {
    push: vi.fn(),
    refresh: vi.fn(),
  },
  markNotificationReadActionMock: vi.fn(),
}))

vi.mock('next/navigation', () => ({
  useRouter: () => routerMock,
}))

vi.mock('@/features/notifications/actions', () => ({
  listNotificationsAction: vi.fn(),
  markNotificationReadAction: markNotificationReadActionMock,
  markAllNotificationsReadAction: vi.fn(),
  declineLinkRequestFromNotificationAction: vi.fn(),
  acceptFamilyInvitationFromNotificationAction: vi.fn(),
  declineFamilyInvitationFromNotificationAction: vi.fn(),
}))

import { NotificationsPageView } from '@/features/notifications/components/NotificationsPageView'

function UnreadBadgeProbe() {
  const { unreadCount } = useNotifications()
  return <span data-testid="unread-probe">{unreadCount}</span>
}

const sampleData: NotificationsListData = {
  items: [
    {
      id: 'notif-1',
      type: 'memory_shared',
      createdAt: new Date().toISOString(),
      readAt: null,
      actor: {
        userId: 'u-2',
        displayName: 'Ana Ruiz',
        username: 'ana.ruiz',
        avatarUrl: null,
      },
      target: {
        kind: 'memory',
        memoryId: 'mem-1',
        memoryTitle: 'Viaje a Oaxaca',
      },
    },
  ],
  nextCursor: null,
  counts: { unread: 1, pendingRequests: 0 },
}

beforeEach(() => {
  routerMock.push.mockReset()
  routerMock.refresh.mockReset()
  markNotificationReadActionMock.mockReset()
  markNotificationReadActionMock.mockResolvedValue(success(null))
})

describe('NotificationsPageView', () => {
  it('keeps optimistic read state and decremented unreadCount without reverting on provider re-render', async () => {
    const user = userEvent.setup()

    render(
      <ToastProvider dismissLabel={appCopy.toastDismiss} regionLabel={appCopy.toastRegion}>
        <NotificationsProvider fetchUnreadCount={() => Promise.resolve(1)}>
          <LinkRequestModalProvider>
            <UnreadBadgeProbe />
            <NotificationsPageView filter="todos" initialData={sampleData} />
          </LinkRequestModalProvider>
        </NotificationsProvider>
      </ToastProvider>,
    )

    expect(screen.getByTestId('unread-probe')).toHaveTextContent('1')

    await user.click(screen.getByText(/Viaje a Oaxaca/))

    expect(markNotificationReadActionMock).toHaveBeenCalledWith('notif-1')
    expect(screen.getByTestId('unread-probe')).toHaveTextContent('0')
    expect(screen.queryByRole('button', { name: notificationsCopy.header.markAllRead })).toBeNull()
  })
})
