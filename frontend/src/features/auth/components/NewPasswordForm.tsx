'use client'

import { useState } from 'react'
import { CheckIcon } from '@/components/atoms/icons'
import { ButtonLink } from '@/components/atoms/Link'
import { PasswordField } from '@/components/molecules/PasswordField'
import {
  StatusActions,
  StatusIcon,
  StatusPanel,
  StatusText,
} from '@/components/molecules/StatusPanel'
import { StatusTitle } from '@/components/molecules/StatusTitle'
import { SubmitButton } from '@/components/molecules/SubmitButton'
import { fieldErrorOf } from '@/lib/action-result'
import { routes } from '@/lib/routes'
import { updatePasswordAction } from '@/features/auth/actions'
import { PasswordRulesChecklist } from '@/components/molecules/PasswordRulesChecklist'
import { authCopy } from '@/features/auth/copy'
import { useFormAction } from '@/hooks/useFormAction'
import { usePasswordRules } from '@/hooks/usePasswordRules'

const { fields, newPassword, passwordSaved, passwordRules } = authCopy

function PasswordSavedStatus() {
  return (
    <StatusPanel labelledBy="password-saved-title">
      <StatusIcon tone="success">
        <CheckIcon size={26} />
      </StatusIcon>
      <StatusTitle id="password-saved-title">{passwordSaved.title}</StatusTitle>
      <StatusText>{passwordSaved.text}</StatusText>
      <StatusActions>
        <ButtonLink href={routes.home}>{passwordSaved.cta}</ButtonLink>
      </StatusActions>
    </StatusPanel>
  )
}

export function NewPasswordForm() {
  const { state, pending, submit } = useFormAction(updatePasswordAction)
  const { password, setPassword, rules } = usePasswordRules()
  const [confirmation, setConfirmation] = useState('')
  const matches = confirmation !== '' && confirmation === password

  if (state?.ok === true) {
    return <PasswordSavedStatus />
  }

  return (
    <form
      onSubmit={submit}
      noValidate
      aria-labelledby="new-password-title"
      aria-busy={pending}
      className="flex flex-1 flex-col gap-5 md:gap-[22px]"
    >
      <h1
        id="new-password-title"
        className="m-0 font-serif text-[32px] leading-[1.05] font-medium tracking-[-0.02em] md:text-[40px]"
      >
        {newPassword.title}
      </h1>
      <PasswordField
        id="new-password"
        name="password"
        label={fields.newPassword}
        showLabel={fields.showPassword}
        hideLabel={fields.hidePassword}
        autoComplete="new-password"
        maxLength={72}
        required
        value={password}
        onChange={(event) => setPassword(event.target.value)}
        error={fieldErrorOf(state, 'password')}
        hintId="new-password-rules"
        hint={
          <PasswordRulesChecklist
            id="new-password-rules"
            rules={rules}
            metLabel={passwordRules.met}
            pendingLabel={passwordRules.pending}
          />
        }
      />
      <PasswordField
        id="new-password-confirmation"
        name="confirmation"
        label={fields.confirmPassword}
        showLabel={fields.showPassword}
        hideLabel={fields.hidePassword}
        autoComplete="new-password"
        required
        value={confirmation}
        onChange={(event) => setConfirmation(event.target.value)}
        error={fieldErrorOf(state, 'confirmation')}
        hintId="new-password-match"
        hint={
          <p
            id="new-password-match"
            aria-live="polite"
            className="m-0 flex min-h-5 items-center gap-1.5 text-[13px] text-success"
          >
            {matches ? (
              <>
                <CheckIcon size={16} />
                {passwordRules.match}
              </>
            ) : null}
          </p>
        }
      />
      <SubmitButton pending={pending} className="mt-auto md:mt-2">
        {newPassword.submit}
      </SubmitButton>
    </form>
  )
}
