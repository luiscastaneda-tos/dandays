'use client'

import { createContext, use, useCallback, useMemo, useState, type ReactNode } from 'react'

export type LinkRequestModalContextValue = {
  readonly activeLinkRequestId: string | null
  readonly openLinkRequest: (linkRequestId: string) => void
  readonly closeLinkRequest: () => void
}

const LinkRequestModalContext = createContext<LinkRequestModalContextValue | null>(null)

export function LinkRequestModalProvider({ children }: { children: ReactNode }) {
  const [activeLinkRequestId, setActiveLinkRequestId] = useState<string | null>(null)

  const openLinkRequest = useCallback((linkRequestId: string) => {
    setActiveLinkRequestId(linkRequestId)
  }, [])

  const closeLinkRequest = useCallback(() => {
    setActiveLinkRequestId(null)
  }, [])

  const value = useMemo<LinkRequestModalContextValue>(
    () => ({
      activeLinkRequestId,
      openLinkRequest,
      closeLinkRequest,
    }),
    [activeLinkRequestId, openLinkRequest, closeLinkRequest],
  )

  return <LinkRequestModalContext value={value}>{children}</LinkRequestModalContext>
}

export function useLinkRequestModal(): LinkRequestModalContextValue {
  const value = use(LinkRequestModalContext)
  if (value === null) {
    throw new Error('useLinkRequestModal must be used inside LinkRequestModalProvider.')
  }
  return value
}
