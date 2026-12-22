import { describe, expect, it } from 'vitest'
import {
  filterMedia,
  groupMediaByUploader,
  orderedForViewer,
} from '@/features/memories/media-gallery'
import type { MediaItem } from '@/features/memories/types'

function makeMedia(id: string, kind: MediaItem['kind'], userId: string, name: string): MediaItem {
  return {
    id,
    kind,
    url: `https://storage.test/${id}`,
    uploadedBy: { userId, displayName: name, avatarUrl: null },
    isCover: false,
    counts: { comments: 0, likes: 0 },
    likedByMe: false,
    myReaction: null,
    reactionCounts: { like: 0, love: 0, haha: 0, sad: 0, wow: 0 },
    canDelete: true,
    createdAt: '2026-12-10T10:00:00.000Z',
  }
}

const items = [
  makeMedia('1', 'photo', 'diego', 'Diego Martínez'),
  makeMedia('2', 'video', 'ana', 'Ana Ruiz'),
  makeMedia('3', 'photo', 'ana', 'Ana Ruiz'),
  makeMedia('4', 'audio', 'lupita', 'Lupita'),
  makeMedia('5', 'photo', 'diego', 'Diego Martínez'),
]

describe('media gallery helpers', () => {
  it('filters by kind and keeps everything for all', () => {
    expect(filterMedia(items, 'photo').map((item) => item.id)).toEqual(['1', '3', '5'])
    expect(filterMedia(items, 'audio').map((item) => item.id)).toEqual(['4'])
    expect(filterMedia(items, 'all')).toHaveLength(5)
  })

  it('groups by uploader with the viewer first, then by how many they uploaded', () => {
    const groups = groupMediaByUploader(items, 'ana')
    expect(groups.map((group) => [group.userId, group.isViewer, group.items.length])).toEqual([
      ['ana', true, 2],
      ['diego', false, 2],
      ['lupita', false, 1],
    ])
  })

  it('orders items the way they are shown so the viewer moves through them in order', () => {
    const groups = groupMediaByUploader(items, 'ana')
    expect(orderedForViewer(groups, items).map((item) => item.id)).toEqual([
      '2',
      '3',
      '1',
      '5',
      '4',
    ])
    expect(orderedForViewer(null, items).map((item) => item.id)).toEqual(['1', '2', '3', '4', '5'])
  })
})
