import type { ActionResult } from '@/lib/action-result'
import { memoriesCopy } from '@/features/memories/copy'

export const COVER_IMAGE_INPUT_ACCEPT = 'image/jpeg,image/png,image/webp'

const COVER_IMAGE_MAX_BYTES = 10 * 1024 * 1024

const ALLOWED_COVER_MIMES = new Set(['image/jpeg', 'image/png', 'image/webp'])

export type CoverFileValidation =
  { valid: true; mimeType: string; sizeBytes: number } | { valid: false; reason: string }

export function validateCoverImageFile(file: { type: string; size: number }): CoverFileValidation {
  if (file.size <= 0) {
    return { valid: false, reason: memoriesCopy.upload.validationEmptyFile }
  }
  const normalizedMime = file.type.trim().toLowerCase()
  if (!ALLOWED_COVER_MIMES.has(normalizedMime)) {
    return { valid: false, reason: memoriesCopy.validation.coverTypeNotAllowed }
  }
  if (file.size > COVER_IMAGE_MAX_BYTES) {
    return { valid: false, reason: memoriesCopy.validation.coverFileTooLarge }
  }
  return { valid: true, mimeType: normalizedMime, sizeBytes: file.size }
}

export async function uploadIndependentCoverImage<TCover>(params: {
  file: File
  requestUploadUrl: (input: {
    contentType: string
    sizeBytes: number
  }) => Promise<ActionResult<{ uploadUrl: string; storageKey: string }>>
  saveCover: (storageKey: string) => Promise<ActionResult<TCover>>
}): Promise<{ ok: true; cover: TCover } | { ok: false; message: string }> {
  const checked = validateCoverImageFile(params.file)
  if (!checked.valid) {
    return { ok: false, message: checked.reason }
  }

  const urlRes = await params.requestUploadUrl({
    contentType: checked.mimeType,
    sizeBytes: checked.sizeBytes,
  })
  if (!urlRes.ok) {
    return { ok: false, message: urlRes.error.message }
  }

  try {
    const putRes = await fetch(urlRes.data.uploadUrl, {
      method: 'PUT',
      headers: { 'Content-Type': checked.mimeType },
      body: params.file,
    })
    if (!putRes.ok) {
      return { ok: false, message: memoriesCopy.toasts.uploadFailed }
    }
  } catch {
    return { ok: false, message: memoriesCopy.toasts.uploadFailed }
  }

  const saved = await params.saveCover(urlRes.data.storageKey)
  if (!saved.ok) {
    return { ok: false, message: saved.error.message }
  }
  return { ok: true, cover: saved.data }
}
