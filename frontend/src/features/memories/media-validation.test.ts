import { describe, expect, it } from 'vitest'
import {
  MAX_BYTES_BY_KIND,
  mediaKindForMime,
  validateMediaFile,
} from '@/features/memories/media-validation'

describe('media-validation', () => {
  it('classifies allowed photo, audio, and video MIME types', () => {
    expect(mediaKindForMime('image/jpeg')).toBe('photo')
    expect(mediaKindForMime('image/heic')).toBe('photo')
    expect(mediaKindForMime('audio/mpeg')).toBe('audio')
    expect(mediaKindForMime('audio/x-m4a')).toBe('audio')
    expect(mediaKindForMime('video/mp4')).toBe('video')
    expect(mediaKindForMime('video/quicktime')).toBe('video')
    expect(mediaKindForMime('application/pdf')).toBeNull()
  })

  it('rejects empty files and unsupported types', () => {
    expect(validateMediaFile({ type: 'image/jpeg', size: 0 })).toEqual({
      valid: false,
      reason: 'El archivo está vacío.',
    })
    expect(validateMediaFile({ type: 'application/pdf', size: 1024 })).toEqual({
      valid: false,
      reason: 'Tipo de archivo no permitido.',
    })
  })

  it('enforces v1 per-kind size limits (15/25/50 MB)', () => {
    expect(validateMediaFile({ type: 'image/jpeg', size: MAX_BYTES_BY_KIND.photo })).toEqual({
      valid: true,
      kind: 'photo',
      mimeType: 'image/jpeg',
      sizeBytes: MAX_BYTES_BY_KIND.photo,
    })

    expect(validateMediaFile({ type: 'image/jpeg', size: MAX_BYTES_BY_KIND.photo + 1 })).toEqual({
      valid: false,
      reason: 'Supera el máximo permitido (15 MB).',
    })

    expect(validateMediaFile({ type: 'audio/mpeg', size: MAX_BYTES_BY_KIND.audio + 1 })).toEqual({
      valid: false,
      reason: 'Supera el máximo permitido (25 MB).',
    })

    expect(validateMediaFile({ type: 'video/mp4', size: MAX_BYTES_BY_KIND.video + 1 })).toEqual({
      valid: false,
      reason: 'Supera el máximo permitido (50 MB).',
    })
  })
})
