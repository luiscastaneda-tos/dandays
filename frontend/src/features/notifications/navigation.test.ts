import { describe, expect, it } from 'vitest'
import { notificationDestination } from '@/features/notifications/navigation'
import type { NotificationItem } from '@/features/notifications/types'

const MEMORY_ID = '66666666-6666-4666-8666-666666666666'

function itemWith(target: NotificationItem['target'], type: NotificationItem['type']) {
  return {
    id: '33333333-3333-4333-8333-333333333333',
    type,
    createdAt: '2026-12-15T10:00:00.000Z',
    readAt: null,
    actor: null,
    target,
  } satisfies NotificationItem
}

describe('notificationDestination', () => {
  it('opens the photo gallery when someone added media to your memory', () => {
    const item = itemWith(
      {
        kind: 'memory_media',
        memoryId: MEMORY_ID,
        memoryTitle: 'Viaje a Oaxaca',
        photos: 3,
        videos: 0,
        audios: 0,
      },
      'memory_media_added',
    )

    expect(notificationDestination(item)).toEqual({
      kind: 'page',
      href: `/recuerdos/${MEMORY_ID}/fotos`,
    })
  })

  it('opens memory detail or photo lightbox for comment and like activity notifications', () => {
    const mediaId = '99999999-9999-4999-8999-999999999999'
    const onMemory = itemWith(
      {
        kind: 'memory_activity',
        memoryId: MEMORY_ID,
        memoryTitle: 'Viaje a Oaxaca',
        mediaId: null,
        mediaKind: null,
      },
      'memory_commented',
    )
    const onPhoto = itemWith(
      {
        kind: 'memory_activity',
        memoryId: MEMORY_ID,
        memoryTitle: 'Viaje a Oaxaca',
        mediaId,
        mediaKind: 'photo',
      },
      'memory_liked',
    )

    expect(notificationDestination(onMemory)).toEqual({
      kind: 'page',
      href: `/recuerdos/${MEMORY_ID}`,
    })
    expect(notificationDestination(onPhoto)).toEqual({
      kind: 'page',
      href: `/recuerdos/${MEMORY_ID}?foto=${mediaId}`,
    })
  })

  it('opens /cuenta/membresia for family invitation, membership and billing notifications', () => {
    expect(
      notificationDestination(
        itemWith(
          {
            kind: 'family_invitation',
            invitationId: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
            status: 'pending',
            planName: 'Familiar',
          },
          'family_invitation_received',
        ),
      ),
    ).toEqual({ kind: 'page', href: '/cuenta/membresia' })
    expect(
      notificationDestination(itemWith({ kind: 'membership' }, 'family_member_removed')),
    ).toEqual({ kind: 'page', href: '/cuenta/membresia' })
    expect(
      notificationDestination(
        itemWith(
          { kind: 'billing', status: 'past_due', planName: 'Familiar' },
          'subscription_payment_failed',
        ),
      ),
    ).toEqual({ kind: 'page', href: '/cuenta/membresia' })
    expect(
      notificationDestination(
        itemWith(
          { kind: 'billing', status: 'active', planName: 'Personal' },
          'subscription_started',
        ),
      ),
    ).toEqual({ kind: 'page', href: '/cuenta/membresia' })
    expect(
      notificationDestination(
        itemWith(
          { kind: 'billing', status: 'active', planName: 'Familiar' },
          'subscription_cancel_scheduled',
        ),
      ),
    ).toEqual({ kind: 'page', href: '/cuenta/membresia' })
    expect(
      notificationDestination(
        itemWith(
          { kind: 'billing', status: 'canceled', planName: 'Familiar' },
          'subscription_ended',
        ),
      ),
    ).toEqual({ kind: 'page', href: '/cuenta/membresia' })
  })

  it('goes nowhere when the target is no longer available', () => {
    const item = itemWith({ kind: 'unavailable' }, 'memory_media_added')

    expect(notificationDestination(item)).toEqual({ kind: 'none' })
  })
})
