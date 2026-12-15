import { describe, expect, it } from 'vitest'
import { summarizeMemoryMedia } from './media-rules'

describe('summarizeMemoryMedia', () => {
  it('counts kinds and picks the explicit cover when present among ready photos', () => {
    const result = summarizeMemoryMedia(
      [
        { id: 'p-latest', kind: 'photo', storageKey: 'k/latest.jpg' },
        { id: 'v-1', kind: 'video', storageKey: 'k/v1.mp4' },
        { id: 'p-chosen', kind: 'photo', storageKey: 'k/chosen.jpg' },
        { id: 'a-1', kind: 'audio', storageKey: 'k/a1.mp3' },
      ],
      'p-chosen',
    )

    expect(result).toEqual({
      photos: 2,
      videos: 1,
      audios: 1,
      cover: { mediaId: 'p-chosen', storageKey: 'k/chosen.jpg', isAuto: false },
    })
  })

  it('falls back to the latest photo with isAuto true when coverMediaId is null or missing', () => {
    const result = summarizeMemoryMedia(
      [
        { id: 'v-1', kind: 'video', storageKey: 'k/v1.mp4' },
        { id: 'p-latest', kind: 'photo', storageKey: 'k/latest.jpg' },
        { id: 'p-old', kind: 'photo', storageKey: 'k/old.jpg' },
      ],
      'p-deleted',
    )

    expect(result.cover).toEqual({
      mediaId: 'p-latest',
      storageKey: 'k/latest.jpg',
      isAuto: true,
    })
  })

  it('returns null cover when there are no photos', () => {
    const result = summarizeMemoryMedia(
      [{ id: 'a-1', kind: 'audio', storageKey: 'k/a1.mp3' }],
      null,
    )

    expect(result).toEqual({ photos: 0, videos: 0, audios: 1, cover: null })
  })
})
