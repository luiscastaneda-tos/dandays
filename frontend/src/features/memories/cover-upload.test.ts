import { beforeEach, describe, expect, it, vi } from 'vitest'
import { failure, success } from '@/lib/action-result'
import { memoriesCopy } from '@/features/memories/copy'
import {
  uploadIndependentCoverImage,
  validateCoverImageFile,
} from '@/features/memories/cover-upload'

describe('cover-upload', () => {
  beforeEach(() => {
    vi.restoreAllMocks()
  })

  it('validates cover image mime types and 10 MB limit', () => {
    expect(validateCoverImageFile({ type: 'image/jpeg', size: 1024 })).toEqual({
      valid: true,
      mimeType: 'image/jpeg',
      sizeBytes: 1024,
    })
    expect(validateCoverImageFile({ type: 'image/heic', size: 1024 })).toEqual({
      valid: false,
      reason: memoriesCopy.validation.coverTypeNotAllowed,
    })
    expect(validateCoverImageFile({ type: 'image/png', size: 11 * 1024 * 1024 })).toEqual({
      valid: false,
      reason: memoriesCopy.validation.coverFileTooLarge,
    })
    expect(validateCoverImageFile({ type: 'image/webp', size: 0 })).toEqual({
      valid: false,
      reason: memoriesCopy.upload.validationEmptyFile,
    })
  })

  it('requests signed upload url, PUTs the file, and saves the cover via storageKey', async () => {
    const fetchMock = vi.fn().mockResolvedValue({ ok: true })
    vi.stubGlobal('fetch', fetchMock)

    const requestUploadUrl = vi
      .fn()
      .mockResolvedValue(
        success({ uploadUrl: 'https://upload.test/cover', storageKey: 'covers/1' }),
      )
    const saveCover = vi
      .fn()
      .mockResolvedValue(success({ mediaId: null, url: 'https://cdn.test/1', isAuto: false }))

    const file = new File(['img'], 'cover.png', { type: 'image/png' })
    const result = await uploadIndependentCoverImage({ file, requestUploadUrl, saveCover })

    expect(requestUploadUrl).toHaveBeenCalledWith({ contentType: 'image/png', sizeBytes: 3 })
    expect(fetchMock).toHaveBeenCalledWith('https://upload.test/cover', {
      method: 'PUT',
      headers: { 'Content-Type': 'image/png' },
      body: file,
    })
    expect(saveCover).toHaveBeenCalledWith('covers/1')
    expect(result).toEqual({
      ok: true,
      cover: { mediaId: null, url: 'https://cdn.test/1', isAuto: false },
    })
  })

  it('returns error message when requestUploadUrl fails', async () => {
    const result = await uploadIndependentCoverImage({
      file: new File(['img'], 'cover.jpg', { type: 'image/jpeg' }),
      requestUploadUrl: vi.fn().mockResolvedValue(failure('No pudimos subir')),
      saveCover: vi.fn(),
    })
    expect(result).toEqual({ ok: false, message: 'No pudimos subir' })
  })
})
