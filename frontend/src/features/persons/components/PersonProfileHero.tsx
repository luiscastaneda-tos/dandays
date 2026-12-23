'use client'

import type { ChangeEvent } from 'react'
import { Avatar } from '@/components/atoms/Avatar'
import { avatarToneFor } from '@/components/atoms/avatar-tone'
import { Button } from '@/components/atoms/Button'
import { CakeIcon, PencilIcon, PlusIcon } from '@/components/atoms/icons'
import { ButtonLink } from '@/components/atoms/Link'
import { Spinner } from '@/components/atoms/Spinner'
import { avatarContentTypes } from '@/lib/avatar-upload'
import { formatBirthdayShort } from '@/lib/format-date'
import { initialsOf } from '@/lib/initials'
import { routes } from '@/lib/routes'
import { personsCopy } from '@/features/persons/copy'
import type { PersonItem } from '@/features/persons/types'

type PersonProfileHeroProps = {
  person: PersonItem
  uploadingPhoto: boolean
  onQuickPhotoChange: (event: ChangeEvent<HTMLInputElement>) => void
  onEdit: () => void
}

export function PersonProfileHero({
  person,
  uploadingPhoto,
  onQuickPhotoChange,
  onEdit,
}: PersonProfileHeroProps) {
  const { profile } = personsCopy
  const birthdayShort = formatBirthdayShort(person.birthday)

  return (
    <section className="flex flex-col items-center gap-5 rounded-card border border-line-soft bg-surface p-6 text-center md:flex-row md:items-center md:justify-between md:p-7 md:text-left">
      <div className="flex flex-col items-center gap-4 md:flex-row md:gap-5">
        <div className="relative">
          <Avatar
            src={person.avatarUrl}
            alt={person.displayName}
            initials={initialsOf(person.displayName)}
            size="lg"
            tone={avatarToneFor(person.id)}
          />
          <input
            id="person-quick-photo"
            type="file"
            accept={avatarContentTypes.join(',')}
            disabled={uploadingPhoto}
            onChange={onQuickPhotoChange}
            className="peer sr-only"
          />
          <label
            htmlFor="person-quick-photo"
            aria-label={profile.changePhoto}
            title={profile.changePhoto}
            className={`absolute right-0 bottom-0 inline-flex size-8 items-center justify-center rounded-full border-2 border-surface bg-primary text-on-primary shadow-sm transition-colors hover:bg-primary-hover peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-primary ${
              uploadingPhoto ? 'pointer-events-none opacity-70' : 'cursor-pointer'
            }`}
          >
            {uploadingPhoto ? <Spinner size={14} /> : <PencilIcon size={14} />}
          </label>
        </div>

        <div className="flex flex-col gap-1.5">
          <h1 className="m-0 font-serif text-[30px] leading-[1.1] font-medium tracking-[-0.02em] text-ink md:text-[36px]">
            {person.displayName}
          </h1>
          {person.relationship !== null || birthdayShort !== null ? (
            <p className="m-0 flex flex-wrap items-center justify-center gap-2 text-sm text-muted md:justify-start">
              {person.relationship !== null ? <span>{person.relationship}</span> : null}
              {person.relationship !== null && birthdayShort !== null ? (
                <span aria-hidden="true">·</span>
              ) : null}
              {birthdayShort !== null ? (
                <span className="inline-flex items-center gap-1">
                  <CakeIcon />
                  {birthdayShort}
                </span>
              ) : null}
            </p>
          ) : null}
          {person.tags.length > 0 ? (
            <div className="mt-1 flex flex-wrap justify-center gap-1.5 md:justify-start">
              {person.tags.map((tag) => (
                <span
                  key={tag.id}
                  className="rounded-full bg-canvas px-2.5 py-0.5 text-xs font-medium text-ink-soft"
                >
                  {tag.name}
                </span>
              ))}
            </div>
          ) : null}
        </div>
      </div>

      <div className="hidden flex-wrap items-center gap-2.5 md:flex">
        <Button variant="secondary" size="sm" onClick={onEdit}>
          <PencilIcon size={15} />
          {profile.edit}
        </Button>
        <ButtonLink href={routes.memories} size="sm">
          <PlusIcon size={16} />
          {profile.newMemoryWith(person.displayName)}
        </ButtonLink>
      </div>
    </section>
  )
}
