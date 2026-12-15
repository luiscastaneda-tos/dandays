import { z } from 'zod'
import { failure, success, type ActionResult } from '@/lib/action-result'
import { appCopy } from '@/lib/app-copy'
import { uploadFileToSignedUrl } from '@/lib/supabase/storage'

export const AVATAR_BUCKET = 'avatars'

export const AVATAR_MAX_BYTES = 5 * 1024 * 1024

export const AVATAR_MAX_DIMENSION = 512

const AVATAR_OUTPUT_QUALITY = 0.85

export const avatarContentTypes = ['image/jpeg', 'image/png', 'image/webp'] as const

export type AvatarContentType = (typeof avatarContentTypes)[number]

export type AvatarUploadInput = {
  contentType: AvatarContentType
  sizeBytes: number
}

export type AvatarUploadTicket = {
  path: string
  token: string
}

export type AvatarUploadMessages = {
  type: string
  size: string
  invalid: string
  uploadFailed: string
}

const EXTENSION_BY_TYPE: Record<AvatarContentType, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
}

function isAvatarContentType(value: string): value is AvatarContentType {
  return (avatarContentTypes as readonly string[]).includes(value)
}

function replaceExtension(fileName: string, contentType: AvatarContentType): string {
  const extension = EXTENSION_BY_TYPE[contentType]
  const base = fileName.replace(/\.[^.]+$/, '')
  return `${base === '' ? 'avatar' : base}.${extension}`
}

function canvasToBlob(
  canvas: HTMLCanvasElement,
  type: AvatarContentType,
  quality: number,
): Promise<Blob | null> {
  return new Promise((resolve) => {
    canvas.toBlob((blob) => resolve(blob), type, quality)
  })
}

export function hasSelectedFile(value: FormDataEntryValue | null): value is File {
  return value instanceof File && (value.size > 0 || value.name !== '')
}

export function createAvatarUploadSchema(
  messages: Pick<AvatarUploadMessages, 'type' | 'size' | 'invalid'>,
) {
  return z.object({
    contentType: z.enum(avatarContentTypes, { error: messages.type }),
    sizeBytes: z
      .number()
      .int()
      .positive({ error: messages.invalid })
      .max(AVATAR_MAX_BYTES, { error: messages.size }),
  })
}

export async function resizeAvatarIfNeeded(file: File): Promise<File> {
  if (
    file.size === 0 ||
    !isAvatarContentType(file.type) ||
    typeof document === 'undefined' ||
    typeof createImageBitmap !== 'function'
  ) {
    return file
  }

  let bitmap: ImageBitmap | null = null
  try {
    bitmap = await createImageBitmap(file)
    const longestSide = Math.max(bitmap.width, bitmap.height)
    if (longestSide <= AVATAR_MAX_DIMENSION) {
      return file
    }

    const scale = AVATAR_MAX_DIMENSION / longestSide
    const canvas = document.createElement('canvas')
    canvas.width = Math.max(1, Math.round(bitmap.width * scale))
    canvas.height = Math.max(1, Math.round(bitmap.height * scale))
    const context = canvas.getContext('2d')
    if (context === null) {
      return file
    }
    context.drawImage(bitmap, 0, 0, canvas.width, canvas.height)

    let blob = await canvasToBlob(canvas, 'image/webp', AVATAR_OUTPUT_QUALITY)
    if (blob === null || blob.type !== 'image/webp') {
      blob = await canvasToBlob(canvas, file.type, AVATAR_OUTPUT_QUALITY)
    }
    if (blob === null || blob.size === 0 || !isAvatarContentType(blob.type)) {
      return file
    }
    if (blob.size >= file.size) {
      return file
    }

    return new File([blob], replaceExtension(file.name, blob.type), { type: blob.type })
  } catch {
    return file
  } finally {
    bitmap?.close()
  }
}

export async function uploadPreparedAvatar(
  file: File,
  requestTicket: (input: AvatarUploadInput) => Promise<ActionResult<AvatarUploadTicket>>,
  messages: AvatarUploadMessages,
): Promise<ActionResult<string>> {
  const prepared = await resizeAvatarIfNeeded(file)
  const schema = createAvatarUploadSchema(messages)
  const parsed = schema.safeParse({ contentType: prepared.type, sizeBytes: prepared.size })
  if (!parsed.success) {
    const message = parsed.error.issues[0]?.message ?? messages.invalid
    return failure(appCopy.validation.checkFields, { avatar: [message] })
  }

  const ticket = await requestTicket(parsed.data)
  if (!ticket.ok) {
    return ticket
  }

  const uploaded = await uploadFileToSignedUrl(
    AVATAR_BUCKET,
    ticket.data.path,
    ticket.data.token,
    prepared,
  )
  if (!uploaded) {
    return failure(messages.uploadFailed)
  }

  return success(ticket.data.path)
}
