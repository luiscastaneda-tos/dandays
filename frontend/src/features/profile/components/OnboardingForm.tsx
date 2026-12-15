'use client'

import { useState, type FormEvent } from 'react'
import { ArrowRightIcon } from '@/components/atoms/icons'
import { Chip } from '@/components/atoms/Chip'
import { AvatarPicker } from '@/components/molecules/AvatarPicker'
import { SubmitButton } from '@/components/molecules/SubmitButton'
import { TextField } from '@/components/molecules/TextField'
import { useFormAction } from '@/hooks/useFormAction'
import { fieldErrorOf } from '@/lib/action-result'
import { avatarContentTypes } from '@/lib/avatar-upload'
import { initialsOf } from '@/lib/initials'
import { UsernameStatus } from '@/features/profile/components/UsernameStatus'
import { profileCopy } from '@/features/profile/copy'
import { useUsernameAvailability } from '@/features/profile/hooks/useUsernameAvailability'
import { submitOnboarding } from '@/features/profile/submitOnboarding'

const { onboarding, fields } = profileCopy

export function OnboardingForm({ suggestedDisplayName }: { suggestedDisplayName: string }) {
  const { state, pending, submit } = useFormAction(submitOnboarding)
  const [displayName, setDisplayName] = useState(suggestedDisplayName)
  const [username, setUsername] = useState('')
  const [usernameEdited, setUsernameEdited] = useState(false)
  const availability = useUsernameAvailability(username)

  const serverUsernameError = fieldErrorOf(state, 'username')
  const usernameError = usernameEdited ? undefined : serverUsernameError

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    setUsernameEdited(false)
    submit(event)
  }

  return (
    <form
      onSubmit={handleSubmit}
      noValidate
      aria-labelledby="onboarding-title"
      aria-busy={pending}
      className="flex flex-1 flex-col gap-[22px]"
    >
      <div className="flex flex-col gap-2">
        <span className="text-sm text-muted">{onboarding.eyebrow}</span>
        <h1
          id="onboarding-title"
          className="m-0 font-serif text-[34px] leading-[1.05] font-medium tracking-[-0.02em] md:text-[40px]"
        >
          {onboarding.title}
        </h1>
        <p className="m-0 text-[15px] text-ink-soft md:text-base">{onboarding.text}</p>
      </div>

      <AvatarPicker
        id="onboarding-avatar"
        name="avatar"
        accept={avatarContentTypes.join(',')}
        initials={initialsOf(displayName)}
        uploadLabel={fields.avatarUpload}
        changeLabel={fields.avatarChange}
        removeLabel={fields.avatarRemove}
        previewAlt={fields.avatarAlt}
        hint={fields.avatarHint}
        error={fieldErrorOf(state, 'avatar')}
      />

      <TextField
        id="onboarding-display-name"
        name="displayName"
        type="text"
        label={fields.displayName}
        autoComplete="name"
        required
        maxLength={50}
        value={displayName}
        onChange={(event) => setDisplayName(event.target.value)}
        error={fieldErrorOf(state, 'displayName')}
      />

      <TextField
        id="onboarding-username"
        name="username"
        type="text"
        label={fields.username}
        autoComplete="username"
        autoCapitalize="none"
        autoCorrect="off"
        spellCheck={false}
        required
        maxLength={30}
        value={username}
        onChange={(event) => {
          setUsernameEdited(true)
          setUsername(event.target.value.toLowerCase())
        }}
        error={usernameError}
        hintId={usernameError === undefined ? 'onboarding-username-status' : undefined}
        hint={
          usernameError === undefined ? (
            <div className="flex flex-col gap-2">
              <UsernameStatus id="onboarding-username-status" availability={availability.status} />
              {availability.status === 'taken' && availability.suggestions.length > 0 ? (
                <div className="flex flex-wrap items-center gap-1.5">
                  {availability.suggestions.map((suggestion) => (
                    <Chip
                      key={suggestion}
                      size="sm"
                      onClick={() => {
                        setUsernameEdited(true)
                        setUsername(suggestion)
                      }}
                    >
                      @{suggestion}
                    </Chip>
                  ))}
                </div>
              ) : null}
            </div>
          ) : null
        }
      />

      <p className="m-0 rounded-2xl bg-primary-soft px-4 py-3.5 text-sm text-primary-strong lg:hidden">
        {onboarding.mobileNote}
      </p>

      <SubmitButton pending={pending} className="mt-auto md:self-end md:px-7">
        {onboarding.submit}
        {pending ? null : <ArrowRightIcon />}
      </SubmitButton>
    </form>
  )
}
