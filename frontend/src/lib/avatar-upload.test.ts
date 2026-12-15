import { beforeEach, describe, expect, it, vi } from 'vitest'
import { failure, success } from '@/lib/action-result'
import { appCopy } from '@/lib/app-copy'

const { uploadFileToSignedUrlMock } = vi.hoisted(() => ({
  uploadFileToSignedUrlMock: vi.fn(),
}))

vi.mock('@/lib/supabase/storage', () => ({
  uploadFileToSignedUrl: uploadFileToSignedUrlMock,
}))

import {
  AVATAR_BUCKET,
  AVATAR_MAX_BYTES,
  createAvatarUploadSchema,
  hasSelectedFile,
  resizeAvatarIfNeeded,
  uploadPreparedAvatar,
} from '@/lib/avatar-upload'

const messages = {
  type: 'Tipo inválido',
  size: 'Muy grande',
  invalid: 'Archivo inválido',
  uploadFailed: 'No se pudo subir',
}

beforeEach(() => {
  uploadFileToSignedUrlMock.mockReset()
})

describe('avatar-upload helpers', () => {
  it('detects whether a FormData entry represents a selected file', () => {
    expect(hasSelectedFile(null)).toBe(false)
    expect(hasSelectedFile('texto')).toBe(false)
    expect(hasSelectedFile(new File([], '', { type: 'application/octet-stream' }))).toBe(false)
    expect(hasSelectedFile(new File([], 'vacio.png', { type: 'image/png' }))).toBe(true)
    expect(hasSelectedFile(new File(['img'], 'foto.webp', { type: 'image/webp' }))).toBe(true)
  })

  it('validates content type and byte bounds through createAvatarUploadSchema', () => {
    const schema = createAvatarUploadSchema(messages)

    expect(schema.safeParse({ contentType: 'image/webp', sizeBytes: 1024 }).success).toBe(true)
    expect(
      schema.safeParse({ contentType: 'image/jpeg', sizeBytes: AVATAR_MAX_BYTES }).success,
    ).toBe(true)

    const badType = schema.safeParse({ contentType: 'image/gif', sizeBytes: 1024 })
    expect(badType.success).toBe(false)
    if (!badType.success) {
      expect(badType.error.issues[0]?.message).toBe(messages.type)
    }

    const empty = schema.safeParse({ contentType: 'image/png', sizeBytes: 0 })
    expect(empty.success).toBe(false)
    if (!empty.success) {
      expect(empty.error.issues[0]?.message).toBe(messages.invalid)
    }

    const oversized = schema.safeParse({
      contentType: 'image/png',
      sizeBytes: AVATAR_MAX_BYTES + 1,
    })
    expect(oversized.success).toBe(false)
    if (!oversized.success) {
      expect(oversized.error.issues[0]?.message).toBe(messages.size)
    }
  })

  it('returns the original file untouched when browser image APIs are unavailable', async () => {
    const file = new File(['raw-bytes'], 'foto.png', { type: 'image/png' })
    expect(await resizeAvatarIfNeeded(file)).toBe(file)
  })

  it('uploads a valid file after requesting a signed ticket', async () => {
    const file = new File(['abc'], 'foto.webp', { type: 'image/webp' })
    const requestTicket = vi.fn().mockResolvedValue(
      success({
        path: 'users/u-1/pic.webp',
        token: 'signed-token',
      }),
    )
    uploadFileToSignedUrlMock.mockResolvedValue(true)

    const result = await uploadPreparedAvatar(file, requestTicket, messages)

    expect(result).toEqual(success('users/u-1/pic.webp'))
    expect(requestTicket).toHaveBeenCalledWith({
      contentType: 'image/webp',
      sizeBytes: 3,
    })
    expect(uploadFileToSignedUrlMock).toHaveBeenCalledWith(
      AVATAR_BUCKET,
      'users/u-1/pic.webp',
      'signed-token',
      file,
    )
  })

  it('stops on validation, ticket, or storage errors', async () => {
    const requestTicket = vi.fn()
    const badFile = new File(['x'], 'foto.gif', { type: 'image/gif' })

    expect(await uploadPreparedAvatar(badFile, requestTicket, messages)).toEqual(
      failure(appCopy.validation.checkFields, { avatar: [messages.type] }),
    )
    expect(requestTicket).not.toHaveBeenCalled()

    const validFile = new File(['abc'], 'foto.png', { type: 'image/png' })
    requestTicket.mockResolvedValueOnce(failure('Ticket error'))
    expect(await uploadPreparedAvatar(validFile, requestTicket, messages)).toEqual(
      failure('Ticket error'),
    )
    expect(uploadFileToSignedUrlMock).not.toHaveBeenCalled()

    requestTicket.mockResolvedValueOnce(success({ path: 'users/u-1/pic.png', token: 'tok' }))
    uploadFileToSignedUrlMock.mockResolvedValueOnce(false)
    expect(await uploadPreparedAvatar(validFile, requestTicket, messages)).toEqual(
      failure(messages.uploadFailed),
    )
  })
})
