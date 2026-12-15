import { describe, expect, it } from 'vitest'
import { describeAddedMedia } from '@/features/notifications/media-summary'

describe('describeAddedMedia', () => {
  it('uses the singular article for a single item', () => {
    expect(describeAddedMedia({ photos: 1, videos: 0, audios: 0 })).toBe('una foto')
    expect(describeAddedMedia({ photos: 0, videos: 1, audios: 0 })).toBe('un video')
  })

  it('joins several kinds with commas and a final "y"', () => {
    expect(describeAddedMedia({ photos: 12, videos: 1, audios: 0 })).toBe('12 fotos y un video')
    expect(describeAddedMedia({ photos: 3, videos: 2, audios: 1 })).toBe(
      '3 fotos, 2 videos y un audio',
    )
  })

  it('falls back to a neutral word when every count is zero', () => {
    expect(describeAddedMedia({ photos: 0, videos: 0, audios: 0 })).toBe('contenido')
  })
})
