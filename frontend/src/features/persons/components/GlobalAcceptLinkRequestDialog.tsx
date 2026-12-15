'use client'

import { AcceptLinkRequestModal } from '@/features/persons/components/AcceptLinkRequestModal'
import { useLinkRequestModal } from '@/providers/LinkRequestModalProvider'

export function GlobalAcceptLinkRequestDialog() {
  const { activeLinkRequestId, closeLinkRequest } = useLinkRequestModal()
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
