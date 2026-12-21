export type MediaKindValue = 'photo' | 'audio' | 'video'

export const MEDIA_MAX_BATCH_FILES = 20
export const MEDIA_READ_URL_TTL_SECONDS = 3600
export const PUBLIC_MEDIA_READ_URL_TTL_SECONDS = 600
export const MEMORY_EXCERPT_MAX_LENGTH = 80
export const MEDIA_SIZE_TOLERANCE_RATIO = 0.01

export const MEDIA_MAX_BYTES_BY_KIND: Readonly<Record<MediaKindValue, number>> = {
  photo: 15 * 1024 * 1024,
  audio: 25 * 1024 * 1024,
  video: 50 * 1024 * 1024,
}

const EXTENSIONS_BY_KIND_AND_MIME: Readonly<
  Record<MediaKindValue, Readonly<Record<string, string>>>
> = {
  photo: {
    'image/jpeg': 'jpg',
    'image/png': 'png',
    'image/webp': 'webp',
    'image/heic': 'heic',
  },
  audio: {
    'audio/mpeg': 'mp3',
    'audio/mp4': 'm4a',
    'audio/x-m4a': 'm4a',
  },
  video: {
    'video/mp4': 'mp4',
    'video/quicktime': 'mov',
  },
}

export function extensionForMedia(kind: MediaKindValue, contentType: string): string | null {
  const normalized = contentType.trim().toLowerCase()
  return EXTENSIONS_BY_KIND_AND_MIME[kind][normalized] ?? null
}

export function buildMemoryMediaPath(
  accountId: string,
  memoryId: string,
  mediaId: string,
  extension: string,
): string {
  return `accounts/${accountId}/memories/${memoryId}/${mediaId}.${extension}`
}

export function isWithinSizeTolerance(declaredBytes: number, actualBytes: number): boolean {
  if (declaredBytes === actualBytes) {
    return true
  }
  const tolerance = Math.max(1024, Math.ceil(declaredBytes * MEDIA_SIZE_TOLERANCE_RATIO))
  return Math.abs(actualBytes - declaredBytes) <= tolerance
}

export function buildMemoryExcerpt(description: string | null): string | null {
  if (description === null) {
    return null
  }
  const normalized = description.trim().replace(/\s+/g, ' ')
  if (normalized === '') {
    return null
  }
  if (normalized.length <= MEMORY_EXCERPT_MAX_LENGTH) {
    return normalized
  }
  const slice = normalized.slice(0, MEMORY_EXCERPT_MAX_LENGTH)
  const lastSpace = slice.lastIndexOf(' ')
  const cleanCut = lastSpace >= 40 ? slice.slice(0, lastSpace) : slice
  return `${cleanCut.trimEnd()}…`
}

export interface MediaCoverSummary {
  readonly mediaId: string
  readonly storageKey: string
  readonly isAuto: boolean
}

export interface MemoryMediaSummary {
  readonly photos: number
  readonly videos: number
  readonly audios: number
  readonly cover: MediaCoverSummary | null
}

export function summarizeMemoryMedia(
  media: readonly {
    readonly id: string
    readonly kind: MediaKindValue
    readonly storageKey: string
  }[],
  coverMediaId: string | null,
): MemoryMediaSummary {
  let photos = 0
  let videos = 0
  let audios = 0
  let chosenCover: MediaCoverSummary | null = null
  let latestPhoto: MediaCoverSummary | null = null
  for (const item of media) {
    if (item.kind === 'photo') {
      photos += 1
      latestPhoto ??= { mediaId: item.id, storageKey: item.storageKey, isAuto: true }
      if (item.id === coverMediaId) {
        chosenCover = { mediaId: item.id, storageKey: item.storageKey, isAuto: false }
      }
    } else if (item.kind === 'video') {
      videos += 1
    } else {
      audios += 1
    }
  }
  return {
    photos,
    videos,
    audios,
    cover: chosenCover ?? latestPhoto,
  }
}
