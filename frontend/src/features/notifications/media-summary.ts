import { notificationsCopy } from '@/features/notifications/copy'

type AddedMediaCounts = {
  photos: number
  videos: number
  audios: number
}

function describeUnit(count: number, [one, many]: readonly [string, string]): string | null {
  if (count <= 0) {
    return null
  }
  return count === 1 ? one : `${String(count)} ${many}`
}

export function describeAddedMedia(counts: AddedMediaCounts): string {
  const { mediaUnits, mediaJoiner, mediaFallback } = notificationsCopy.items
  const parts = [
    describeUnit(counts.photos, mediaUnits.photo),
    describeUnit(counts.videos, mediaUnits.video),
    describeUnit(counts.audios, mediaUnits.audio),
  ].filter((part): part is string => part !== null)
  if (parts.length === 0) {
    return mediaFallback
  }
  if (parts.length === 1) {
    return parts[0] ?? mediaFallback
  }
  return `${parts.slice(0, -1).join(', ')}${mediaJoiner}${parts.at(-1) ?? ''}`
}
