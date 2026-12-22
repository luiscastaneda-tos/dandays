export type CoverResourceScope = 'folders' | 'memories'

export const COVER_MAX_BYTES = 10 * 1024 * 1024

const COVER_EXTENSIONS: Readonly<Record<string, string>> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
}

export const COVER_ALLOWED_CONTENT_TYPES = ['image/jpeg', 'image/png', 'image/webp'] as const

export type CoverContentType = (typeof COVER_ALLOWED_CONTENT_TYPES)[number]

export function extensionForCoverContentType(contentType: string): string | null {
  return COVER_EXTENSIONS[contentType.trim().toLowerCase()] ?? null
}

export function buildCoverStorageKey(
  accountId: string,
  scope: CoverResourceScope,
  resourceId: string,
  coverId: string,
  extension: string,
): string {
  return `accounts/${accountId}/covers/${scope}/${resourceId}/${coverId}.${extension}`
}

export function isOwnedCoverStorageKey(
  storageKey: string,
  accountId: string,
  scope: CoverResourceScope,
  resourceId: string,
): boolean {
  const prefix = `accounts/${accountId}/covers/${scope}/${resourceId}/`
  if (!storageKey.startsWith(prefix)) {
    return false
  }
  const remainder = storageKey.slice(prefix.length)
  return /^[0-9a-f-]{36}\.(?:jpg|png|webp)$/i.test(remainder)
}
