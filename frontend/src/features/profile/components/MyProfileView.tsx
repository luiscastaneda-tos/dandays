'use client'

import { useRouter } from 'next/navigation'
import { useEffect, useReducer, type FormEvent } from 'react'
import { Button } from '@/components/atoms/Button'
import { Chip } from '@/components/atoms/Chip'
import { AlertIcon, ArrowLeftIcon, CheckIcon } from '@/components/atoms/icons'
import { Input } from '@/components/atoms/Input'
import { Spinner } from '@/components/atoms/Spinner'
import { UnstyledButton } from '@/components/atoms/UnstyledButton'
import { ConfirmDialog } from '@/components/molecules/ConfirmDialog'
import { FormField, fieldAccessibilityProps } from '@/components/molecules/FormField'
import { InlineAlert } from '@/components/molecules/InlineAlert'
import { TextField } from '@/components/molecules/TextField'
import { uploadPreparedAvatar } from '@/lib/avatar-upload'
import { routes } from '@/lib/routes'
import { requestAvatarUploadAction, updateProfileAction } from '@/features/profile/actions'
import { AccountShortcutsCard } from '@/features/profile/components/AccountShortcutsCard'
import { ProfilePhotoControl } from '@/features/profile/components/ProfilePhotoControl'
import { ProfilePreviewCard } from '@/features/profile/components/ProfilePreviewCard'
import { profileCopy } from '@/features/profile/copy'
import {
  createInitialMyProfileState,
  myProfileReducer,
} from '@/features/profile/hooks/myProfile.reducer'
import {
  useUsernameAvailability,
  type UsernameAvailabilityStatus,
} from '@/features/profile/hooks/useUsernameAvailability'
import {
  DISPLAY_NAME_MAX_LENGTH,
  isValidUsername,
  normalizeUsername,
  usernameValidationMessage,
} from '@/features/profile/schemas'
import { useProfile } from '@/providers/ProfileProvider'
import { useToast } from '@/providers/ToastProvider'

type MyProfileViewProps = {
  maskedEmail: string | null
}

function InlineUsernameBadge({ status }: { status: UsernameAvailabilityStatus }) {
  const { availability } = profileCopy
  switch (status) {
    case 'current':
      return (
        <span className="inline-flex flex-none items-center gap-1 text-xs font-medium text-muted">
          <CheckIcon size={14} />
          {availability.current}
        </span>
      )
    case 'checking':
      return (
        <span className="inline-flex flex-none items-center gap-1 text-xs font-medium text-muted">
          <Spinner size={13} />
          {availability.checking}
        </span>
      )
    case 'available':
      return (
        <span className="inline-flex flex-none items-center gap-1 text-xs font-semibold text-success">
          <CheckIcon size={14} />
          {availability.available}
        </span>
      )
    case 'taken':
      return (
        <span className="inline-flex flex-none items-center gap-1 text-xs font-semibold text-danger">
          <AlertIcon size={14} />
          {availability.taken}
        </span>
      )
    case 'empty':
    case 'invalid':
    case 'unknown':
      return null
  }
}

export function MyProfileView({ maskedEmail }: MyProfileViewProps) {
  const router = useRouter()
  const profile = useProfile()
  const toast = useToast()
  const { edit, fields, validation, availability: availabilityCopy } = profileCopy

  const [state, dispatch] = useReducer(
    myProfileReducer,
    createInitialMyProfileState(profile.displayName, profile.username),
  )

  const trimmedName = state.displayName.trim()
  const normalizedUsername = normalizeUsername(state.username)
  const nameChanged = trimmedName !== profile.displayName
  const usernameChanged = normalizedUsername !== profile.username
  const isDirty = nameChanged || usernameChanged

  const availability = useUsernameAvailability(state.username, {
    currentUsername: profile.username,
    refreshNonce: state.refreshNonce,
  })

  const effectiveUsernameStatus: UsernameAvailabilityStatus =
    state.takenUsername !== null && state.takenUsername === normalizedUsername
      ? 'taken'
      : availability.status

  const nameError =
    trimmedName === ''
      ? validation.displayNameRequired
      : trimmedName.length > DISPLAY_NAME_MAX_LENGTH
        ? validation.displayNameTooLong
        : undefined

  const usernameFormatError =
    normalizedUsername === ''
      ? validation.usernameLength
      : (usernameValidationMessage(normalizedUsername) ?? undefined)

  const usernameError =
    effectiveUsernameStatus === 'invalid' || normalizedUsername === ''
      ? usernameFormatError
      : undefined

  const usernameBlocked =
    usernameChanged &&
    (!isValidUsername(normalizedUsername) ||
      effectiveUsernameStatus === 'checking' ||
      effectiveUsernameStatus === 'taken')

  const canSave = isDirty && nameError === undefined && !usernameBlocked && !state.saving

  useEffect(() => {
    if (!isDirty) {
      return
    }
    function handleBeforeUnload(event: BeforeUnloadEvent) {
      event.preventDefault()
    }
    function handleDocumentClick(event: MouseEvent) {
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0) {
        return
      }
      const target = event.target instanceof Element ? event.target.closest('a[href]') : null
      if (!(target instanceof HTMLAnchorElement)) {
        return
      }
      const href = target.getAttribute('href')
      if (href === null || !href.startsWith('/') || href === routes.accountProfile) {
        return
      }
      event.preventDefault()
      event.stopPropagation()
      dispatch({ type: 'request_leave', href })
    }
    window.addEventListener('beforeunload', handleBeforeUnload)
    document.addEventListener('click', handleDocumentClick, true)
    return () => {
      window.removeEventListener('beforeunload', handleBeforeUnload)
      document.removeEventListener('click', handleDocumentClick, true)
    }
  }, [isDirty])

  async function executeSave() {
    dispatch({ type: 'save_start' })
    const payload: { displayName?: string; username?: string } = {
      ...(nameChanged ? { displayName: trimmedName } : {}),
      ...(usernameChanged ? { username: normalizedUsername } : {}),
    }
    try {
      const result = await updateProfileAction(payload)
      if (!result.ok) {
        if (result.error.fieldErrors?.username !== undefined) {
          dispatch({ type: 'save_username_taken', username: normalizedUsername })
          return
        }
        dispatch({ type: 'save_error', message: result.error.message })
        return
      }
      dispatch({
        type: 'save_success',
        displayName: result.data.displayName,
        username: result.data.username,
      })
      toast.success(edit.savedToast)
      router.refresh()
    } catch {
      dispatch({ type: 'save_error', message: edit.saveError })
    }
  }

  function handleFormSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!canSave) {
      return
    }
    if (usernameChanged) {
      dispatch({ type: 'set_confirm_username', open: true })
      return
    }
    void executeSave()
  }

  async function handleSelectPhoto(file: File) {
    dispatch({ type: 'photo_start' })
    try {
      const uploaded = await uploadPreparedAvatar(file, requestAvatarUploadAction, {
        type: validation.avatarType,
        size: validation.avatarSize,
        invalid: validation.avatarInvalid,
        uploadFailed: edit.photoUploadError,
      })
      if (!uploaded.ok) {
        dispatch({
          type: 'photo_error',
          message: uploaded.error.fieldErrors?.avatar?.[0] ?? uploaded.error.message,
        })
        return
      }
      const saved = await updateProfileAction({ avatarPath: uploaded.data })
      if (!saved.ok) {
        dispatch({ type: 'photo_error', message: edit.photoUploadError })
        return
      }
      dispatch({ type: 'photo_done' })
      toast.success(edit.photoSavedToast)
      router.refresh()
    } catch {
      dispatch({ type: 'photo_error', message: edit.photoUploadError })
    }
  }

  async function handleRemovePhoto() {
    dispatch({ type: 'photo_start' })
    try {
      const saved = await updateProfileAction({ avatarPath: null })
      if (!saved.ok) {
        dispatch({ type: 'photo_error', message: edit.photoUploadError })
        return
      }
      dispatch({ type: 'photo_done' })
      toast.success(edit.photoRemovedToast)
      router.refresh()
    } catch {
      dispatch({ type: 'photo_error', message: edit.photoUploadError })
    }
  }

  function handleMobileBack() {
    if (isDirty) {
      dispatch({ type: 'request_leave', href: routes.home })
      return
    }
    if (window.history.length > 1) {
      router.back()
      return
    }
    router.push(routes.home)
  }

  const previewName = trimmedName !== '' ? trimmedName : profile.displayName
  const previewUsername = normalizedUsername !== '' ? normalizedUsername : profile.username

  const usernameBoxBorder =
    effectiveUsernameStatus === 'available'
      ? 'border-success focus-within:border-success'
      : effectiveUsernameStatus === 'taken' || effectiveUsernameStatus === 'invalid'
        ? 'border-danger focus-within:border-danger'
        : 'border-line focus-within:border-primary'

  const usernameFieldId = 'profile-username'
  const usernameHintId = 'profile-username-hint'
  const usernameA11y = fieldAccessibilityProps(usernameFieldId, usernameError, usernameHintId)

  return (
    <div className="flex flex-1 flex-col gap-5 pb-32 md:pb-6">
      <div className="flex items-center gap-2 md:hidden">
        <UnstyledButton
          onClick={handleMobileBack}
          aria-label={edit.backLabel}
          className="inline-flex min-h-11 items-center gap-2 rounded-xl px-1 text-base font-semibold text-ink hover:text-primary"
        >
          <ArrowLeftIcon size={18} />
          <span>{edit.title}</span>
        </UnstyledButton>
      </div>

      <header className="hidden flex-col gap-1 md:flex">
        <h1 className="m-0 font-serif text-[36px] leading-[1.08] font-medium tracking-[-0.02em] text-ink">
          {edit.title}
        </h1>
        <p className="m-0 text-[15px] text-muted">{edit.subtitle}</p>
      </header>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_340px] lg:items-start">
        <form
          id="my-profile-form"
          onSubmit={handleFormSubmit}
          noValidate
          className="flex flex-col gap-6 rounded-card border border-line-soft bg-surface p-5 md:p-7"
        >
          <div className="hidden flex-col gap-1 md:flex">
            <h2 className="m-0 text-base font-semibold text-ink">{edit.sectionTitle}</h2>
            <p className="m-0 text-sm text-muted">{edit.sectionSubtitle}</p>
          </div>

          <ProfilePhotoControl
            avatarUrl={profile.avatarUrl}
            displayName={profile.displayName}
            username={profile.username}
            busy={state.photoBusy}
            error={state.photoError}
            menuOpen={state.photoMenuOpen}
            onOpenMenu={(open) => dispatch({ type: 'set_photo_menu', open })}
            onSelectFile={(file) => void handleSelectPhoto(file)}
            onRemovePhoto={() => void handleRemovePhoto()}
          />

          <TextField
            id="profile-display-name"
            name="displayName"
            type="text"
            label={fields.displayName}
            labelAside={
              <span className="text-xs font-medium text-muted">
                {state.displayName.length}/{DISPLAY_NAME_MAX_LENGTH}
              </span>
            }
            autoComplete="name"
            maxLength={DISPLAY_NAME_MAX_LENGTH}
            value={state.displayName}
            disabled={state.saving}
            onChange={(event) => dispatch({ type: 'set_display_name', value: event.target.value })}
            error={nameError}
          />

          <FormField
            id={usernameFieldId}
            label={fields.usernameShort}
            error={usernameError}
            hint={
              usernameError === undefined ? (
                <div id={usernameHintId} aria-live="polite" className="flex flex-col gap-2">
                  {effectiveUsernameStatus === 'taken' ? (
                    <>
                      <span className="text-xs text-danger">
                        {availabilityCopy.suggestionsPrompt}
                      </span>
                      {availability.suggestions.length > 0 ? (
                        <div className="flex flex-wrap items-center gap-1.5">
                          {availability.suggestions.map((suggestion) => (
                            <Chip
                              key={suggestion}
                              size="sm"
                              onClick={() => dispatch({ type: 'set_username', value: suggestion })}
                            >
                              @{suggestion}
                            </Chip>
                          ))}
                        </div>
                      ) : null}
                    </>
                  ) : (
                    <span className="text-xs text-muted">{fields.usernameRules}</span>
                  )}
                </div>
              ) : null
            }
          >
            <div
              className={`flex h-12 items-center gap-1.5 rounded-field border bg-surface px-3.5 transition-colors focus-within:outline-2 focus-within:outline-offset-0 focus-within:outline-primary ${usernameBoxBorder}`}
            >
              <span aria-hidden="true" className="select-none text-[15px] font-medium text-muted">
                @
              </span>
              <Input
                id={usernameFieldId}
                name="username"
                type="text"
                variant="plain"
                autoComplete="username"
                autoCapitalize="none"
                autoCorrect="off"
                spellCheck={false}
                maxLength={30}
                value={state.username}
                disabled={state.saving}
                onChange={(event) =>
                  dispatch({
                    type: 'set_username',
                    value: event.target.value.toLowerCase().replace(/\s+/g, ''),
                  })
                }
                aria-invalid={
                  effectiveUsernameStatus === 'taken' || usernameError !== undefined
                    ? true
                    : undefined
                }
                aria-describedby={usernameA11y['aria-describedby']}
                className="min-w-0 flex-1 bg-transparent text-[15px] text-ink focus-visible:outline-none"
              />
              <span aria-live="polite" className="flex-none">
                <InlineUsernameBadge status={effectiveUsernameStatus} />
              </span>
            </div>
          </FormField>

          <p className="m-0 text-xs text-muted md:hidden">{fields.avatarMobileHint}</p>

          {state.saveError !== null ? <InlineAlert>{state.saveError}</InlineAlert> : null}

          <div className="hidden items-center justify-between gap-3 border-t border-divider-soft pt-5 md:flex">
            <span
              className={`text-sm font-medium ${isDirty ? 'text-primary' : 'text-muted'}`}
              aria-live="polite"
            >
              {isDirty ? edit.unsavedChanges : edit.noChanges}
            </span>
            <div className="flex items-center gap-2.5">
              <Button
                variant="secondary"
                size="sm"
                disabled={!isDirty || state.saving}
                onClick={() =>
                  dispatch({
                    type: 'discard',
                    displayName: profile.displayName,
                    username: profile.username,
                  })
                }
              >
                {edit.discard}
              </Button>
              <Button type="submit" size="sm" loading={state.saving} disabled={!canSave}>
                {state.saving ? edit.saving : edit.save}
              </Button>
            </div>
          </div>
        </form>

        <div className="flex flex-col gap-5">
          <ProfilePreviewCard
            avatarUrl={profile.avatarUrl}
            displayName={previewName}
            username={previewUsername}
          />
          <AccountShortcutsCard
            maskedEmail={maskedEmail}
            planName={profile.account.plan.name}
            usedBytes={profile.account.storage.usedBytes}
            limitBytes={profile.account.storage.limitBytes}
            createdAt={profile.createdAt}
          />
        </div>
      </div>

      {isDirty ? (
        <div className="fixed inset-x-0 bottom-16 z-30 border-t border-line-soft bg-surface/95 px-4 py-3 shadow-memo backdrop-blur-xs md:hidden">
          <div className="flex items-center justify-between gap-3">
            <span className="text-xs font-semibold text-primary">{edit.unsavedChanges}</span>
            <div className="flex items-center gap-2">
              <Button
                variant="secondary"
                size="sm"
                disabled={state.saving}
                onClick={() =>
                  dispatch({
                    type: 'discard',
                    displayName: profile.displayName,
                    username: profile.username,
                  })
                }
              >
                {edit.discard}
              </Button>
              <Button
                type="submit"
                form="my-profile-form"
                size="sm"
                loading={state.saving}
                disabled={!canSave}
              >
                {state.saving ? edit.saving : edit.saveShort}
              </Button>
            </div>
          </div>
        </div>
      ) : null}

      <ConfirmDialog
        open={state.confirmUsernameOpen}
        title={edit.confirmUsernameTitle(normalizedUsername)}
        description={edit.confirmUsernameBody(profile.username)}
        confirmLabel={edit.confirmUsernameSubmit}
        confirmVariant="primary"
        cancelLabel={edit.confirmUsernameCancel}
        closeLabel={edit.confirmUsernameCancel}
        pending={state.saving}
        onConfirm={() => void executeSave()}
        onClose={() => dispatch({ type: 'set_confirm_username', open: false })}
      />

      <ConfirmDialog
        open={state.pendingLeaveHref !== null}
        title={edit.confirmLeaveTitle}
        description={edit.confirmLeaveBody}
        confirmLabel={edit.confirmLeaveAction}
        confirmVariant="danger"
        cancelLabel={edit.confirmLeaveStay}
        closeLabel={edit.confirmLeaveStay}
        onConfirm={() => {
          const target = state.pendingLeaveHref
          dispatch({ type: 'cancel_leave' })
          if (target !== null) {
            router.push(target)
          }
        }}
        onClose={() => dispatch({ type: 'cancel_leave' })}
      />
    </div>
  )
}
