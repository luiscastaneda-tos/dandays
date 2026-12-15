import { describe, expect, it } from 'vitest'
import { groupOnThisDayByYear } from '@/features/memories/on-this-day'
import type { OnThisDayItem } from '@/features/memories/types'

function makeItem(id: string, yearsAgo: number): OnThisDayItem {
  return {
    card: {
      id,
      title: `Recuerdo ${id}`,
      excerpt: null,
      happenedAt: '2025-12-15',
      happenedAtIsEstimated: false,
      place: null,
      folder: { id: '33333333-3333-4333-8333-333333333333', path: 'Familia' },
      cover: null,
      counts: { photos: 0, videos: 0, audios: 0, comments: 0, likes: 0 },
      access: null,
      createdAt: '2025-12-16T00:00:00.000Z',
    },
    yearsAgo,
    isMine: true,
    owner: {
      userId: '11111111-1111-4111-8111-111111111111',
      displayName: 'Ana Ruiz',
      avatarUrl: null,
    },
  }
}

describe('groupOnThisDayByYear', () => {
  it('groups memories by how many years ago they happened, closest first', () => {
    const groups = groupOnThisDayByYear([makeItem('a', 4), makeItem('b', 1), makeItem('c', 4)])
    expect(
      groups.map((group) => [group.yearsAgo, group.items.map((item) => item.card.id)]),
    ).toEqual([
      [1, ['b']],
      [4, ['a', 'c']],
    ])
  })
})
