import { memoriesCopy } from '@/features/memories/copy'

export type MediaKind = 'photo' | 'audio' | 'video'

export const MAX_UPLOAD_BATCH_FILES = 20

const MEGABYTE = 1024 * 1024

export const MAX_BYTES_BY_KIND: Record<MediaKind, number> = {
  photo: 15 * MEGABYTE,
  audio: 25 * MEGABYTE,
  video: 50 * MEGABYTE,
}

const MAX_LABEL_BY_KIND: Record<MediaKind, string> = {
  photo: '15 MB',
  audio: '25 MB',
  video: '50 MB',
}

const MIME_TO_KIND: ReadonlyMap<string, MediaKind> = new Map([
  ['image/jpeg', 'photo'],
  ['image/png', 'photo'],
  ['image/webp', 'photo'],
  ['image/heic', 'photo'],
  ['audio/mpeg', 'audio'],
  ['audio/mp4', 'audio'],
  ['audio/x-m4a', 'audio'],
  ['video/mp4', 'video'],
  ['video/quicktime', 'video'],
])

export const MEDIA_FILE_INPUT_ACCEPT = [
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/heic',
  'audio/mpeg',
  'audio/mp4',
  'audio/x-m4a',
  'video/mp4',
  'video/quicktime',
].join(',')

export function mediaKindForMime(mimeType: string): MediaKind | null {
  return MIME_TO_KIND.get(mimeType.trim().toLowerCase()) ?? null
}

export type FileValidationOutcome =
  | { valid: true; kind: MediaKind; mimeType: string; sizeBytes: number }
  | { valid: false; reason: string }

export function validateMediaFile(file: { type: string; size: number }): FileValidationOutcome {
  if (file.size <= 0) {
    return { valid: false, reason: memoriesCopy.upload.validationEmptyFile }
  }
  const normalizedMime = file.type.trim().toLowerCase()
  const kind = mediaKindForMime(normalizedMime)
  if (kind === null) {
    return { valid: false, reason: memoriesCopy.upload.validationTypeNotAllowed }
  }
  if (file.size > MAX_BYTES_BY_KIND[kind]) {
    return {
      valid: false,
      reason: memoriesCopy.upload.validationFileTooLarge(MAX_LABEL_BY_KIND[kind]),
    }
  }
  return { valid: true, kind, mimeType: normalizedMime, sizeBytes: file.size }
}
