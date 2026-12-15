'use client'

import type { ReactNode } from 'react'
import { Avatar } from '@/components/atoms/Avatar'
import { initialsOf } from '@/lib/initials'
import { profileCopy } from '@/features/profile/copy'
import { useProfile } from '@/providers/ProfileProvider'

export function ProfileHome({ actions }: { actions: ReactNode }) {
  const profile = useProfile()

  return (
    <section
      aria-labelledby="home-title"
      className="flex flex-col items-start gap-6 rounded-card border border-line-soft bg-surface p-8"
    >
      <div className="flex items-center gap-4 md:gap-5">
        <Avatar
          src={profile.avatarUrl}
          alt={profile.displayName}
          initials={initialsOf(profile.displayName)}
          size="md"
        />
        <div className="flex flex-col gap-1">
          <h1
            id="home-title"
            className="m-0 font-serif text-[34px] leading-[1.05] font-medium tracking-[-0.02em] md:text-[44px]"
          >
            {profileCopy.home.greeting}, {profile.displayName}
          </h1>
          <p className="m-0 text-base text-muted">@{profile.username}</p>
        </div>
      </div>
      {actions}
    </section>
  )
}
