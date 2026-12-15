import NextLink from 'next/link'
import { Avatar } from '@/components/atoms/Avatar'
import { avatarToneFor } from '@/components/atoms/avatar-tone'
import { CakeIcon } from '@/components/atoms/icons'
import { ButtonLink, TextLink } from '@/components/atoms/Link'
import { DashboardCard } from '@/components/molecules/DashboardCard'
import { RetryPanel } from '@/components/molecules/RetryPanel'
import { formatCalendarDateShort } from '@/lib/format-date'
import { initialsOf } from '@/lib/initials'
import { routes } from '@/lib/routes'
import { personsCopy } from '@/features/persons/copy'
import type { UpcomingBirthdayItem } from '@/features/persons/types'

const TITLE_ID = 'today-birthdays-title'

function whenLabel(item: UpcomingBirthdayItem): string {
  const { birthdays } = personsCopy
  if (item.daysUntil === 0) {
    return birthdays.today
  }
  if (item.daysUntil === 1) {
    return birthdays.tomorrow
  }
  const short = formatCalendarDateShort(item.nextBirthday) ?? ''
  return short.split(' ').slice(0, 2).join(' ')
}

function BirthdayRow({ item }: { item: UpcomingBirthdayItem }) {
  const { birthdays } = personsCopy
  const { person } = item
  const isToday = item.daysUntil === 0
  const realName =
    person.linkedUser !== null && person.linkedUser.displayName !== person.displayName
      ? person.linkedUser.displayName
      : null
  const subtitle = [realName, birthdays.turns(item.turnsAge)].filter(Boolean).join(' · ')

  return (
    <li>
      <NextLink
        href={routes.personDetail(person.id)}
        className={`flex items-center gap-3 rounded-2xl px-2 py-2 transition-colors hover:bg-canvas focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary ${
          isToday ? 'bg-primary-soft/60' : ''
        }`}
      >
        <Avatar
          src={person.avatarUrl}
          alt=""
          initials={initialsOf(person.displayName)}
          tone={avatarToneFor(person.id)}
          size="sm"
        />
        <span className="flex min-w-0 flex-1 flex-col">
          <span className="truncate text-sm font-semibold text-ink">{person.displayName}</span>
          <span className="truncate text-xs text-muted">
            {isToday ? birthdays.todayBanner : subtitle}
          </span>
        </span>
        <span
          className={`shrink-0 text-xs font-semibold ${isToday ? 'text-primary' : 'text-ink-soft'}`}
        >
          {whenLabel(item)}
        </span>
      </NextLink>
    </li>
  )
}

export function UpcomingBirthdaysCard({
  items,
}: {
  items: readonly UpcomingBirthdayItem[] | null
}) {
  const { birthdays } = personsCopy

  return (
    <DashboardCard id={TITLE_ID} icon={<CakeIcon size={15} />} title={birthdays.title}>
      {items === null ? (
        <RetryPanel message={birthdays.loadError} retryLabel={birthdays.retry} />
      ) : items.length === 0 ? (
        <div className="flex flex-col gap-1.5 rounded-2xl bg-canvas px-4 py-4">
          <p className="m-0 text-sm font-semibold text-ink">{birthdays.emptyTitle}</p>
          <p className="m-0 text-xs text-muted">{birthdays.emptyDescription}</p>
          <ButtonLink
            href={routes.persons}
            variant="secondary"
            size="sm"
            className="mt-2 self-start"
          >
            {birthdays.emptyAction}
          </ButtonLink>
        </div>
      ) : (
        <>
          <ul className="m-0 -mx-2 flex list-none flex-col gap-1 p-0">
            {items.map((item) => (
              <BirthdayRow key={item.person.id} item={item} />
            ))}
          </ul>
          <TextLink href={routes.persons} className="self-start text-sm font-semibold">
            {birthdays.seeAll}
          </TextLink>
        </>
      )}
    </DashboardCard>
  )
}
