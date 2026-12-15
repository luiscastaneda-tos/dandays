import { routes } from '@/lib/routes'
import type { NotificationItem } from '@/features/notifications/types'

export type NotificationDestination =
  | { kind: 'link_request'; linkRequestId: string }
  | { kind: 'page'; href: string }
  | { kind: 'none' }

export function notificationDestination(item: NotificationItem): NotificationDestination {
  const { target } = item
  if (target.kind === 'link_request') {
    return target.status === 'pending'
      ? { kind: 'link_request', linkRequestId: target.linkRequestId }
      : { kind: 'none' }
  }
  if (target.kind === 'person') {
    return { kind: 'page', href: routes.personDetail(target.personId) }
  }
  if (target.kind === 'folder') {
    return { kind: 'page', href: routes.folderDetail(target.folderId) }
  }
  if (target.kind === 'memory') {
    return { kind: 'page', href: routes.memoryDetail(target.memoryId) }
  }
  if (target.kind === 'memory_media') {
    return { kind: 'page', href: routes.memoryPhotos(target.memoryId) }
  }
  return { kind: 'none' }
}
