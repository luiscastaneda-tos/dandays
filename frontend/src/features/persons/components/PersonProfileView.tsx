'use client'

import { useRouter } from 'next/navigation'
import { useReducer, type ChangeEvent } from 'react'
import { Button } from '@/components/atoms/Button'
import { Chip } from '@/components/atoms/Chip'
import { ArrowLeftIcon, PencilIcon } from '@/components/atoms/icons'
import { ActionLink } from '@/components/atoms/Link'
import { appCopy } from '@/lib/app-copy'
import { uploadPreparedAvatar } from '@/lib/avatar-upload'
import { routes } from '@/lib/routes'
import { requestPersonAvatarUploadAction, updatePersonAction } from '@/features/persons/actions'
import { InviteByEmailModal } from '@/features/persons/components/InviteByEmailModal'
import { LinkPersonModal } from '@/features/persons/components/LinkPersonModal'
import { PersonDetailsCard } from '@/features/persons/components/PersonDetailsCard'
import { PersonFormModal } from '@/features/persons/components/PersonFormModal'
import { PersonMemoriesSection } from '@/features/persons/components/PersonMemoriesSection'
import { PersonProfileHero } from '@/features/persons/components/PersonProfileHero'
import { PersonRelationsCard } from '@/features/persons/components/PersonRelationsCard'
import { PersonRelationsGraphPanel } from '@/features/persons/components/PersonRelationsGraphPanel'
import { PersonRelationsModals } from '@/features/persons/components/PersonRelationsModals'
import { personsCopy } from '@/features/persons/copy'
import {
  createInitialPersonProfileState,
  personProfileReducer,
} from '@/features/persons/hooks/personProfile.reducer'
import { usePersonRelations } from '@/features/persons/hooks/usePersonRelations'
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
    undefined,
    createInitialPersonProfileState,
  )
  const relations = usePersonRelations({
    personId: initialPerson.id,
    initialRelations,
    initialError: initialRelationsError,
  })

  const person = initialPerson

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

      <PersonProfileHero
        person={person}
        uploadingPhoto={state.uploadingPhoto}
        onQuickPhotoChange={(event) => void handleQuickPhotoChange(event)}
        onEdit={() => dispatch({ type: 'set_modal', modal: 'edit' })}
      />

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
          {relationsCopy.mobileTabRelations(relations.items.length)}
        </Chip>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_320px] lg:items-start">
        <div
          className={
            state.mobileTab === 'memories' ? 'flex flex-col gap-4' : 'hidden flex-col gap-4 lg:flex'
          }
        >
          <div
            role="tablist"
            aria-label={relationsCopy.mainSectionTabsLabel(person.displayName)}
            className="hidden self-start rounded-full border border-line-soft bg-surface p-1 lg:inline-flex lg:items-center lg:gap-1"
          >
            <Chip
              role="tab"
              variant="subtle"
              size="sm"
              selected={state.desktopTab === 'memories'}
              aria-selected={state.desktopTab === 'memories'}
              onClick={() => dispatch({ type: 'set_desktop_tab', tab: 'memories' })}
            >
              {profile.memoriesTitle(person.displayName)}
            </Chip>
            <Chip
              role="tab"
              variant="subtle"
              size="sm"
              selected={state.desktopTab === 'network'}
              aria-selected={state.desktopTab === 'network'}
              onClick={() => dispatch({ type: 'set_desktop_tab', tab: 'network' })}
            >
              {relationsCopy.networkTabTitle(person.displayName)}
            </Chip>
          </div>

          <div className={state.desktopTab === 'memories' ? 'block' : 'block lg:hidden'}>
            <PersonMemoriesSection
              personId={person.id}
              displayName={person.displayName}
              hasLinkedAccount={person.linkedUser !== null}
              initialMemories={initialMemories}
            />
          </div>

          {state.desktopTab === 'network' ? (
            <div className="hidden lg:block">
              <PersonRelationsGraphPanel
                personId={person.id}
                personName={person.displayName}
                personAvatarUrl={person.avatarUrl}
                items={relations.items}
                error={relations.error}
                pending={relations.pending}
                onRetry={() => void relations.handleRetry()}
                onOpenAdd={relations.openAdd}
                onExpandList={() => relations.setListExpanded(true)}
              />
            </div>
          ) : null}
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
              relations={relations}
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

      <PersonRelationsModals
        personId={person.id}
        personName={person.displayName}
        personAvatarUrl={person.avatarUrl}
        tags={initialTags}
        relations={relations}
      />
    </div>
  )
}
