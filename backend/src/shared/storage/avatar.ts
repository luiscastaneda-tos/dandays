import { randomUUID } from 'node:crypto'
import { AppError } from '../errors/app-error'

export const AVATAR_MAX_BYTES = 5 * 1024 * 1024

export const AVATAR_PATH_MAX_LENGTH = 200

export const AVATAR_READ_URL_TTL_SECONDS = 6 * 60 * 60

export const AVATAR_CONTENT_TYPES = ['image/jpeg', 'image/png', 'image/webp'] as const

export type AvatarContentType = (typeof AVATAR_CONTENT_TYPES)[number]

export interface AvatarUploadRequest {
  readonly contentType: AvatarContentType
  readonly sizeBytes: number
}

const AVATAR_EXTENSIONS: Readonly<Record<AvatarContentType, string>> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
}

const AVATAR_FILE_NAME =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(?:jpg|png|webp)$/

export function userAvatarPrefix(userId: string): string {
  return `users/${userId}`
}

export function personAvatarPrefix(accountId: string): string {
  return `persons/${accountId}`
}

export function buildAvatarPath(prefix: string, contentType: AvatarContentType): string {
  return `${prefix}/${randomUUID()}.${AVATAR_EXTENSIONS[contentType]}`
}

export function isAvatarPathInPrefix(prefix: string, path: string): boolean {
  const expectedPrefix = `${prefix}/`
  if (!path.startsWith(expectedPrefix)) {
    return false
  }
  const fileName = path.slice(expectedPrefix.length)
  return !fileName.includes('/') && AVATAR_FILE_NAME.test(fileName)
}

export function assertValidAvatarSize(sizeBytes: number): void {
  if (sizeBytes < 1 || sizeBytes > AVATAR_MAX_BYTES) {
    throw new AppError('VALIDATION_ERROR', {
      fields: [
        {
          field: 'body.sizeBytes',
          message: `The avatar must be between 1 byte and ${String(AVATAR_MAX_BYTES)} bytes (5 MB). Choose a smaller image.`,
        },
      ],
    })
  }
}
