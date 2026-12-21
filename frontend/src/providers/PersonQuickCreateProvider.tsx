'use client'

import { createContext, use, useCallback, useMemo, useState, type ReactNode } from 'react'

export type QuickCreatedPerson = {
  readonly id: string
  readonly displayName: string
  readonly avatarUrl: string | null
}

type PendingQuickCreate = {
  readonly onCreated: (person: QuickCreatedPerson) => void
}

export type PersonQuickCreateContextValue = {
  readonly pending: PendingQuickCreate | null
  readonly requestPersonCreation: (onCreated: (person: QuickCreatedPerson) => void) => void
  readonly closePersonCreation: () => void
}

const PersonQuickCreateContext = createContext<PersonQuickCreateContextValue | null>(null)

export function PersonQuickCreateProvider({
  dialog,
  children,
}: {
  dialog: ReactNode
  children: ReactNode
}) {
  const [pending, setPending] = useState<PendingQuickCreate | null>(null)

  const requestPersonCreation = useCallback((onCreated: (person: QuickCreatedPerson) => void) => {
    setPending({ onCreated })
  }, [])

  const closePersonCreation = useCallback(() => {
    setPending(null)
  }, [])

  const value = useMemo<PersonQuickCreateContextValue>(
    () => ({ pending, requestPersonCreation, closePersonCreation }),
    [pending, requestPersonCreation, closePersonCreation],
  )

  return (
    <PersonQuickCreateContext value={value}>
      {children}
      {dialog}
    </PersonQuickCreateContext>
  )
}

export function usePersonQuickCreate(): PersonQuickCreateContextValue {
  const value = use(PersonQuickCreateContext)
  if (value === null) {
    throw new Error('usePersonQuickCreate must be used inside PersonQuickCreateProvider.')
  }
  return value
}
