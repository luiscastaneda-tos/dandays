'use client'

import { AcceptLinkRequestModal } from '@/features/persons/components/AcceptLinkRequestModal'
import { useNotifications } from '@/providers/NotificationsProvider'

export function GlobalAcceptLinkRequestDialog() {
  const { activeLinkRequestId, closeLinkRequest } = useNotifications()
  if (activeLinkRequestId === null) {
    return null
  }
  return (
    <AcceptLinkRequestModal
      key={activeLinkRequestId}
      linkRequestId={activeLinkRequestId}
      onClose={closeLinkRequest}
    />
  )
}
