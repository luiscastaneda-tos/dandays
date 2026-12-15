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

  it('goes nowhere when the target is no longer available', () => {
    const item = itemWith({ kind: 'unavailable' }, 'memory_media_added')

    expect(notificationDestination(item)).toEqual({ kind: 'none' })
  })
})
