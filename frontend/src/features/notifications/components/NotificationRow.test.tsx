import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { NotificationRow } from '@/features/notifications/components/NotificationRow'
import type { NotificationItem } from '@/features/notifications/types'

function billingNotification(
  type:
    | 'subscription_payment_failed'
    | 'subscription_started'
    | 'subscription_cancel_scheduled'
    | 'subscription_ended',
  status: 'active' | 'past_due' | 'canceled',
  planName: string,
): NotificationItem {
  return {
    id: `notif-${type}`,
    type,
    createdAt: new Date().toISOString(),
    readAt: null,
    actor: null,
    target: {
      kind: 'billing',
      status,
      planName,
    },
  }
}

function renderRow(item: NotificationItem, onSelect = vi.fn()) {
  return render(
    <ul>
      <NotificationRow
        item={item}
        onSelect={onSelect}
        onAcceptRequest={vi.fn()}
        onDeclineRequest={vi.fn().mockResolvedValue(undefined)}
      />
    </ul>,
  )
}

describe('NotificationRow billing notifications', () => {
  it('renders subscription_started without an actor name and notifies on select', async () => {
    const user = userEvent.setup()
    const onSelect = vi.fn()
    const item = billingNotification('subscription_started', 'active', 'Personal')

    const { container } = renderRow(item, onSelect)

    expect(screen.getByText('Tu plan Personal ya está activo.')).toBeInTheDocument()
    expect(container.querySelector('strong')).toBeNull()
    expect(container.querySelector('span.bg-success-soft.text-success')).not.toBeNull()

    await user.click(screen.getByRole('button'))
    expect(onSelect).toHaveBeenCalledWith(item)
  })

  it('renders subscription_cancel_scheduled with warning badge', async () => {
    const user = userEvent.setup()
    const onSelect = vi.fn()
    const item = billingNotification('subscription_cancel_scheduled', 'active', 'Familiar')

    const { container } = renderRow(item, onSelect)

    expect(
      screen.getByText('Tu plan Familiar se cancelará al final del periodo.'),
    ).toBeInTheDocument()
    expect(container.querySelector('strong')).toBeNull()
    expect(container.querySelector('span.bg-warning-soft.text-warning')).not.toBeNull()

    await user.click(screen.getByRole('button'))
    expect(onSelect).toHaveBeenCalledWith(item)
  })

  it('renders subscription_ended with neutral billing badge', async () => {
    const user = userEvent.setup()
    const onSelect = vi.fn()
    const item = billingNotification('subscription_ended', 'canceled', 'Familiar')

    const { container } = renderRow(item, onSelect)

    expect(
      screen.getByText('Tu plan Familiar terminó y volviste al plan Gratis.'),
    ).toBeInTheDocument()
    expect(container.querySelector('strong')).toBeNull()
    expect(container.querySelector('span.bg-surface-hover.text-ink-soft')).not.toBeNull()

    await user.click(screen.getByRole('button'))
    expect(onSelect).toHaveBeenCalledWith(item)
  })

  it('renders subscription_payment_failed with danger badge', () => {
    const item = billingNotification('subscription_payment_failed', 'past_due', 'Familiar')

    const { container } = renderRow(item)

    expect(
      screen.getByText(
        'No pudimos cobrar tu plan Familiar. Actualiza tu tarjeta para no perderlo.',
      ),
    ).toBeInTheDocument()
    expect(container.querySelector('span.bg-danger-soft.text-danger')).not.toBeNull()
  })
})

function reactionNotification(
  overrides: Partial<Extract<NotificationItem['target'], { kind: 'memory_activity' }>>,
): NotificationItem {
  return {
    id: 'notif-reaction',
    type: 'memory_liked',
    createdAt: new Date().toISOString(),
    readAt: null,
    actor: {
      userId: 'u-ana',
      displayName: 'Ana Ruiz',
      username: 'ana.ruiz',
      avatarUrl: null,
    },
    target: {
      kind: 'memory_activity',
      memoryId: 'mem-1',
      memoryTitle: 'Viaje a Oaxaca',
      mediaId: null,
      mediaKind: null,
      ...overrides,
    },
  }
}

describe('NotificationRow grouped memory_liked notifications', () => {
  it.each([
    ['like', '👍'],
    ['love', '❤️'],
    ['haha', '😂'],
    ['sad', '😢'],
    ['wow', '😮'],
  ] as const)(
    'maps reactionKind %s to %s for a single actor on a memory',
    (reactionKind, emoji) => {
      renderRow(reactionNotification({ reactionKind, actorsCount: 1 }))

      expect(
        screen.getByText((_, node) => {
          return (
            node?.tagName === 'P' &&
            node.textContent === `Ana Ruiz reaccionó con ${emoji} a «Viaje a Oaxaca».`
          )
        }),
      ).toBeInTheDocument()
    },
  )

  it('shows single-actor copy for a photo reaction', () => {
    renderRow(
      reactionNotification({
        reactionKind: 'love',
        actorsCount: 1,
        mediaId: 'm-1',
        mediaKind: 'photo',
      }),
    )

    expect(
      screen.getByText((_, node) => {
        return (
          node?.tagName === 'P' &&
          node.textContent === 'Ana Ruiz reaccionó con ❤️ a tu foto en «Viaje a Oaxaca».'
        )
      }),
    ).toBeInTheDocument()
  })

  it('uses singular "persona más" when actorsCount is 2', () => {
    renderRow(reactionNotification({ reactionKind: 'wow', actorsCount: 2 }))

    expect(
      screen.getByText((_, node) => {
        return (
          node?.tagName === 'P' &&
          node.textContent === 'Ana Ruiz y 1 persona más reaccionaron con 😮 a «Viaje a Oaxaca».'
        )
      }),
    ).toBeInTheDocument()
  })

  it('uses plural "personas más" for video reaction when actorsCount > 2', () => {
    renderRow(
      reactionNotification({
        reactionKind: 'haha',
        actorsCount: 4,
        mediaId: 'm-2',
        mediaKind: 'video',
      }),
    )

    expect(
      screen.getByText((_, node) => {
        return (
          node?.tagName === 'P' &&
          node.textContent ===
            'Ana Ruiz y 3 personas más reaccionaron con 😂 a tu video en «Viaje a Oaxaca».'
        )
      }),
    ).toBeInTheDocument()
  })

  it('keeps legacy like copy when reactionKind is absent for a single actor', () => {
    renderRow(reactionNotification({}))

    expect(
      screen.getByText((_, node) => {
        return (
          node?.tagName === 'P' &&
          node.textContent === 'Ana Ruiz le dio me gusta a «Viaje a Oaxaca».'
        )
      }),
    ).toBeInTheDocument()
  })
})
