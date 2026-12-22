import NextLink from 'next/link'
import { Avatar } from '@/components/atoms/Avatar'
import { avatarToneFor } from '@/components/atoms/avatar-tone'
import { Button } from '@/components/atoms/Button'
import { CheckIcon, LinkIcon } from '@/components/atoms/icons'
import { initialsOf } from '@/lib/initials'
import { routes } from '@/lib/routes'
import { personsCopy } from '@/features/persons/copy'
import type { PersonItem } from '@/features/persons/types'

type PersonCardProps = {
  person: PersonItem
  onLinkPerson?: (person: PersonItem) => void
}

export function PersonCard({ person, onLinkPerson }: PersonCardProps) {
  const canQuickLink =
    person.linkedUser === null && person.pendingLink === null && onLinkPerson !== undefined

  return (
    <div className="group flex flex-col items-center justify-between gap-2.5 rounded-card border border-line-soft bg-surface px-4 py-5 text-center transition-[border-color,box-shadow,transform] duration-150 hover:-translate-y-0.5 hover:border-primary/35 hover:shadow-sm">
      <NextLink
        href={routes.personDetail(person.id)}
        className="flex w-full flex-1 flex-col items-center gap-2.5 rounded-xl no-underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
      >
        <Avatar
          src={person.avatarUrl}
          alt={person.displayName}
          initials={initialsOf(person.displayName)}
          size="md"
          tone={avatarToneFor(person.id)}
        />
        <div className="flex w-full flex-col gap-0.5">
          <span className="truncate text-[15px] font-semibold text-ink group-hover:text-primary-strong">
            {person.displayName}
          </span>
          {person.relationship !== null ? (
            <span className="truncate text-xs text-muted">{person.relationship}</span>
          ) : null}
        </div>

        {person.linkedUser !== null ? (
          <span className="inline-flex max-w-full items-center gap-1 rounded-full bg-success-soft px-2.5 py-0.5 text-[11px] font-semibold text-success">
            <CheckIcon size={11} className="flex-none" />
            <span className="truncate">@{person.linkedUser.username}</span>
          </span>
        ) : person.pendingLink !== null ? (
          <span className="inline-flex max-w-full items-center rounded-full bg-primary-soft px-2.5 py-0.5 text-[11px] font-medium text-primary-strong">
            <span className="truncate">{personsCopy.card.pendingBadge}</span>
          </span>
        ) : (
          <span className="inline-flex items-center rounded-full bg-canvas px-2.5 py-0.5 text-[11px] font-medium text-muted">
            {personsCopy.card.unlinkedBadge}
          </span>
        )}

        {person.tags.length > 0 ? (
          <div className="mt-0.5 flex flex-wrap justify-center gap-1">
            {person.tags.slice(0, 3).map((tag) => (
              <span
                key={tag.id}
                className="rounded-full bg-canvas px-2 py-0.5 text-[11px] text-ink-soft"
              >
                {tag.name}
              </span>
            ))}
            {person.tags.length > 3 ? (
              <span className="rounded-full bg-canvas px-2 py-0.5 text-[11px] text-muted">
                +{person.tags.length - 3}
              </span>
            ) : null}
          </div>
        ) : null}
      </NextLink>

      {canQuickLink ? (
        <Button
          variant="ghost"
          size="sm"
          onClick={() => onLinkPerson(person)}
          aria-label={personsCopy.card.linkQuickActionAria(person.displayName)}
          className="min-h-8 gap-1.5 rounded-full px-3 py-1 text-xs"
        >
          <LinkIcon size={13} />
          {personsCopy.card.linkQuickAction}
        </Button>
      ) : null}
    </div>
  )
}
