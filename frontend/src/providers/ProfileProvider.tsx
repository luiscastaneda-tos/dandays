'use client'

import { createContext, use, type ReactNode } from 'react'
import type { CurrentProfile } from '@/lib/api/me'

const ProfileContext = createContext<CurrentProfile | null>(null)

export function ProfileProvider({
  profile,
  children,
}: {
  profile: CurrentProfile
  children: ReactNode
}) {
  return <ProfileContext value={profile}>{children}</ProfileContext>
}

export function useProfile(): CurrentProfile {
  const profile = use(ProfileContext)
  if (profile === null) {
    throw new Error('useProfile must be used within ProfileProvider')
  }
  return profile
}
