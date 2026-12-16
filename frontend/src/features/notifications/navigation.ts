import { routes } from '@/lib/routes'
import type { NotificationItem } from '@/features/notifications/types'

export type NotificationDestination =
  | { kind: 'link_request'; linkRequestId: string }
  | { kind: 'page'; href: string }
  | { kind: 'none' }

export function notificationDestination(item: NotificationItem): NotificationDestination {
  const { target } = item
  switch (target.kind) {
    case 'link_request':
      return target.status === 'pending'
        ? { kind: 'link_request', linkRequestId: target.linkRequestId }
        : { kind: 'none' }
    case 'person':
      return { kind: 'page', href: routes.personDetail(target.personId) }
    case 'folder':
      return { kind: 'page', href: routes.folderDetail(target.folderId) }
    case 'memory':
      return { kind: 'page', href: routes.memoryDetail(target.memoryId) }
    case 'memory_media':
      return { kind: 'page', href: routes.memoryPhotos(target.memoryId) }
    case 'memory_activity':
      return {
        kind: 'page',
        href:
          target.mediaId === null
            ? routes.memoryDetail(target.memoryId)
            : `${routes.memoryDetail(target.memoryId)}?foto=${target.mediaId}`,
      }
    case 'family_invitation':
    case 'membership':
    case 'billing':
      return { kind: 'page', href: routes.accountBilling }
    case 'unavailable':
      return { kind: 'none' }
  }
}
