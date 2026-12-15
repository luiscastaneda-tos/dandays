import type { MediaItem } from '@/features/memories/types'

export type MediaFilter = 'all' | 'photo' | 'video' | 'audio'
export type MediaGrouping = 'uploader' | 'date'

export type MediaUploaderGroup = {
  userId: string
  displayName: string
  avatarUrl: string | null
  isViewer: boolean
  items: MediaItem[]
}

export function filterMedia(items: readonly MediaItem[], filter: MediaFilter): MediaItem[] {
  return filter === 'all' ? [...items] : items.filter((item) => item.kind === filter)
}

export function groupMediaByUploader(
  items: readonly MediaItem[],
  viewerUserId: string,
): MediaUploaderGroup[] {
  const groups = new Map<string, MediaUploaderGroup>()
  for (const item of items) {
    const uploader = item.uploadedBy
    const existing = groups.get(uploader.userId)
    if (existing === undefined) {
      groups.set(uploader.userId, {
        userId: uploader.userId,
        displayName: uploader.displayName,
        avatarUrl: uploader.avatarUrl,
        isViewer: uploader.userId === viewerUserId,
        items: [item],
      })
    } else {
      existing.items.push(item)
    }
  }
  return [...groups.values()].sort((a, b) => {
    if (a.isViewer !== b.isViewer) {
      return a.isViewer ? -1 : 1
    }
    return b.items.length - a.items.length || a.displayName.localeCompare(b.displayName)
  })
}

export function orderedForViewer(
  groups: readonly MediaUploaderGroup[] | null,
  items: readonly MediaItem[],
): MediaItem[] {
  return groups === null ? [...items] : groups.flatMap((group) => group.items)
}
