'use client'

import { useRouter } from 'next/navigation'
import { useCallback, useReducer, type ChangeEvent } from 'react'
import { Avatar } from '@/components/atoms/Avatar'
import { avatarToneFor } from '@/components/atoms/avatar-tone'
import { Button } from '@/components/atoms/Button'
import { Chip } from '@/components/atoms/Chip'
import { ArrowLeftIcon, CakeIcon, PencilIcon, PlusIcon } from '@/components/atoms/icons'
import { ActionLink, ButtonLink } from '@/components/atoms/Link'
import { Spinner } from '@/components/atoms/Spinner'
import { appCopy } from '@/lib/app-copy'
import { avatarContentTypes, uploadPreparedAvatar } from '@/lib/avatar-upload'
import { formatBirthdayShort } from '@/lib/format-date'
import { initialsOf } from '@/lib/initials'
import { routes } from '@/lib/routes'
import { requestPersonAvatarUploadAction, updatePersonAction } from '@/features/persons/actions'
import { InviteByEmailModal } from '@/features/persons/components/InviteByEmailModal'
import { LinkPersonModal } from '@/features/persons/components/LinkPersonModal'
import { PersonDetailsCard } from '@/features/persons/components/PersonDetailsCard'
import { PersonFormModal } from '@/features/persons/components/PersonFormModal'
import { PersonMemoriesSection } from '@/features/persons/components/PersonMemoriesSection'
import { PersonRelationsCard } from '@/features/persons/components/PersonRelationsCard'
import { personsCopy } from '@/features/persons/copy'
import {
  createInitialPersonProfileState,
  personProfileReducer,
} from '@/features/persons/hooks/personProfile.reducer'
import { cancelLinkRequestAction } from '@/features/persons/link-actions'
import { personAvatarUploadMessages } from '@/features/persons/schemas'
import type {
  PersonItem,
  PersonMemoriesData,
  PersonRelationItem,
  TagItem,
} from '@/features/persons/types'
import { useToast } from '@/providers/ToastProvider'

const EMPTY_RELATIONS: PersonRelationItem[] = []

type PersonProfileViewProps = {
  initialPerson: PersonItem
  initialTags: TagItem[]
  initialMemories: PersonMemoriesData
  initialRelations?: PersonRelationItem[]
  initialRelationsError?: boolean
}

export function PersonProfileView({
  initialPerson,
  initialTags,
  initialMemories,
  initialRelations = EMPTY_RELATIONS,
  initialRelationsError = false,
}: PersonProfileViewProps) {
  const router = useRouter()
  const toast = useToast()
  const { profile, toasts, relations: relationsCopy } = personsCopy
  const [state, dispatch] = useReducer(
    personProfileReducer,
    initialRelations.length,
    createInitialPersonProfileState,
  )

  const person = initialPerson
  const birthdayShort = formatBirthdayShort(person.birthday)

  const handleRelationsCountChange = useCallback((count: number) => {
    dispatch({ type: 'set_relations_count', count })
  }, [])

  async function handleQuickPhotoChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (file === undefined || state.uploadingPhoto) {
      return
    }
    dispatch({ type: 'set_uploading_photo', uploading: true })
    try {
      const uploaded = await uploadPreparedAvatar(
        file,
        requestPersonAvatarUploadAction,
        personAvatarUploadMessages,
      )
      if (!uploaded.ok) {
        toast.error(uploaded.error.fieldErrors?.avatar?.[0] ?? uploaded.error.message)
        return
      }
      const updated = await updatePersonAction(person.id, { avatarPath: uploaded.data })
      if (!updated.ok) {
        toast.error(updated.error.message)
        return
      }
      toast.success(toasts.photoUpdated)
      router.refresh()
    } catch {
      toast.error(appCopy.errors.unexpected)
    } finally {
      dispatch({ type: 'set_uploading_photo', uploading: false })
    }
  }

  async function handleCancelPendingLink() {
    if (state.cancelingLink) {
      return
    }
    dispatch({ type: 'set_canceling_link', canceling: true })
    try {
      const result = await cancelLinkRequestAction(person.id)
      if (!result.ok) {
        toast.error(result.error.message)
        return
      }
      toast.success(toasts.linkCanceled)
      router.refresh()
    } catch {
      toast.error(appCopy.errors.unexpected)
    } finally {
      dispatch({ type: 'set_canceling_link', canceling: false })
    }
  }

  return (
    <div className="flex flex-1 flex-col gap-6">
      <div className="flex items-center justify-between gap-2">
        <ActionLink href={routes.persons} className="text-sm text-muted hover:text-ink">
          <ArrowLeftIcon size={16} />
          {profile.back}
        </ActionLink>
        <Button
          variant="ghost"
          size="sm"
          onClick={() => dispatch({ type: 'set_modal', modal: 'edit' })}
          aria-label={profile.edit}
          className="md:hidden"
        >
          <PencilIcon />
          {profile.edit}
        </Button>
      </div>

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
              disabled={state.uploadingPhoto}
              onChange={(event) => void handleQuickPhotoChange(event)}
              className="peer sr-only"
            />
            <label
              htmlFor="person-quick-photo"
              aria-label={profile.changePhoto}
              title={profile.changePhoto}
              className={`absolute right-0 bottom-0 inline-flex size-8 items-center justify-center rounded-full border-2 border-surface bg-primary text-on-primary shadow-sm transition-colors hover:bg-primary-hover peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-primary ${
                state.uploadingPhoto ? 'pointer-events-none opacity-70' : 'cursor-pointer'
              }`}
            >
              {state.uploadingPhoto ? <Spinner size={14} /> : <PencilIcon size={14} />}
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
          <Button
            variant="secondary"
            size="sm"
            onClick={() => dispatch({ type: 'set_modal', modal: 'edit' })}
          >
            <PencilIcon size={15} />
            {profile.edit}
          </Button>
          <ButtonLink href={routes.memories} size="sm">
            <PlusIcon size={16} />
            {profile.newMemoryWith(person.displayName)}
          </ButtonLink>
        </div>
      </section>

      <div
        role="tablist"
        aria-label={person.displayName}
        className="grid grid-cols-3 gap-1 rounded-full border border-line-soft bg-surface p-1 lg:hidden"
      >
        <Chip
          role="tab"
          variant="subtle"
          size="sm"
          selected={state.mobileTab === 'memories'}
          aria-selected={state.mobileTab === 'memories'}
          onClick={() => dispatch({ type: 'set_mobile_tab', tab: 'memories' })}
          className="justify-center"
        >
          {relationsCopy.mobileTabMemories(initialMemories.counts.all)}
        </Chip>
        <Chip
          role="tab"
          variant="subtle"
          size="sm"
          selected={state.mobileTab === 'details'}
          aria-selected={state.mobileTab === 'details'}
          onClick={() => dispatch({ type: 'set_mobile_tab', tab: 'details' })}
          className="justify-center"
        >
          {relationsCopy.mobileTabDetails}
        </Chip>
        <Chip
          role="tab"
          variant="subtle"
          size="sm"
          selected={state.mobileTab === 'relations'}
          aria-selected={state.mobileTab === 'relations'}
          onClick={() => dispatch({ type: 'set_mobile_tab', tab: 'relations' })}
          className="justify-center"
        >
          {relationsCopy.mobileTabRelations(state.relationsCount)}
        </Chip>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_320px] lg:items-start">
        <div className={state.mobileTab === 'memories' ? 'block' : 'hidden lg:block'}>
          <PersonMemoriesSection
            personId={person.id}
            displayName={person.displayName}
            hasLinkedAccount={person.linkedUser !== null}
            initialMemories={initialMemories}
          />
        </div>

        <div
          className={`flex flex-col gap-6 ${
            state.mobileTab === 'memories' ? 'hidden lg:flex' : 'flex'
          }`}
        >
          <div className={state.mobileTab === 'details' ? 'block' : 'hidden lg:block'}>
            <PersonDetailsCard
              person={person}
              cancelingLink={state.cancelingLink}
              onOpenLinkModal={() => dispatch({ type: 'set_modal', modal: 'link' })}
              onOpenInviteModal={() => dispatch({ type: 'set_modal', modal: 'invite' })}
              onCancelPendingLink={() => void handleCancelPendingLink()}
            />
          </div>

          <div className={state.mobileTab === 'relations' ? 'block' : 'hidden lg:block'}>
            <PersonRelationsCard
              key={person.id}
              personId={person.id}
              personName={person.displayName}
              personAvatarUrl={person.avatarUrl}
              initialRelations={initialRelations}
              initialError={initialRelationsError}
              tags={initialTags}
              onCountChange={handleRelationsCountChange}
            />
          </div>
        </div>
      </div>

      {state.activeModal === 'edit' ? (
        <PersonFormModal
          key={`${person.id}-${person.updatedAt}`}
          open
          mode="edit"
          person={person}
          tags={initialTags}
          onClose={() => dispatch({ type: 'set_modal', modal: 'none' })}
          onSaved={() => router.refresh()}
          onDeleted={() => router.replace(routes.persons)}
          onTagCreated={() => router.refresh()}
        />
      ) : null}

      {state.activeModal === 'link' ? (
        <LinkPersonModal
          open
          personId={person.id}
          personName={person.displayName}
          onClose={() => dispatch({ type: 'set_modal', modal: 'none' })}
          onLinked={() => router.refresh()}
        />
      ) : null}

      {state.activeModal === 'invite' ? (
        <InviteByEmailModal
          open
          personId={person.id}
          personName={person.displayName}
          onClose={() => dispatch({ type: 'set_modal', modal: 'none' })}
        />
      ) : null}
    </div>
  )
}
