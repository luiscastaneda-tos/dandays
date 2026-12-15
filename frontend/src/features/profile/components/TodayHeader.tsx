'use client'

import { PlusIcon, UserIcon } from '@/components/atoms/icons'
import { ButtonLink } from '@/components/atoms/Link'
import { routes } from '@/lib/routes'
import { dayPartOf, formatLongToday, type AppToday } from '@/lib/today'
import { profileCopy } from '@/features/profile/copy'
import { useProfile } from '@/providers/ProfileProvider'

export function TodayHeader({ today }: { today: AppToday }) {
  const profile = useProfile()
  const { home } = profileCopy
  const firstName = profile.displayName.split(' ')[0] ?? profile.displayName

  return (
    <header className="flex flex-wrap items-end justify-between gap-4">
      <div className="flex flex-col gap-1">
        <p className="m-0 text-sm font-medium text-muted">{formatLongToday(today.isoDate)}</p>
        <h1 className="m-0 font-serif text-[34px] leading-[1.05] font-medium tracking-[-0.02em] text-ink md:text-[44px]">
          {home[dayPartOf(today.hour)]}, {firstName}
        </h1>
      </div>
      <div className="flex flex-wrap gap-2">
        <ButtonLink href={routes.persons} variant="secondary">
          <UserIcon size={16} />
          {home.addPerson}
        </ButtonLink>
        <ButtonLink href={routes.memories}>
          <PlusIcon size={16} />
          {home.newMemory}
        </ButtonLink>
      </div>
    </header>
  )
}
