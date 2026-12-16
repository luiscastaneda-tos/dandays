'use client'

import { useState } from 'react'
import { Checkbox } from '@/components/atoms/Checkbox'
import { ArrowRightIcon } from '@/components/atoms/icons'
import { TextLink } from '@/components/atoms/Link'
import { FieldError } from '@/components/molecules/FieldError'
import { PasswordField } from '@/components/molecules/PasswordField'
import { SubmitButton } from '@/components/molecules/SubmitButton'
import { TextField } from '@/components/molecules/TextField'
import { fieldErrorOf } from '@/lib/action-result'
import { routes } from '@/lib/routes'
import { signupAction } from '@/features/auth/actions'
import { AuthFormLayout } from '@/features/auth/components/AuthFormLayout'
import { ConfirmEmailStatus } from '@/features/auth/components/ConfirmEmailStatus'
import { EmailTakenStatus } from '@/features/auth/components/EmailTakenStatus'
import { PasswordRulesChecklist } from '@/components/molecules/PasswordRulesChecklist'
import { authCopy } from '@/features/auth/copy'
import { useFormAction } from '@/hooks/useFormAction'
import { usePasswordRules } from '@/hooks/usePasswordRules'

const { fields, signup } = authCopy

function SignupAttempt({ onRestart }: { onRestart: () => void }) {
  const { state, pending, submit } = useFormAction(signupAction)
  const { password, setPassword, rules } = usePasswordRules()
  const termsError = fieldErrorOf(state, 'terms')

  if (state?.ok === true) {
    return state.data.outcome === 'already_registered' ? (
      <EmailTakenStatus email={state.data.email} />
    ) : (
      <ConfirmEmailStatus email={state.data.email} onUseOtherEmail={onRestart} />
    )
  }

  return (
    <AuthFormLayout
      title={signup.title}
      footer={
        <>
          {signup.hasAccount}{' '}
          <TextLink href={routes.login} className="font-semibold">
            {signup.loginLink}
          </TextLink>
        </>
      }
    >
      <form
        onSubmit={submit}
        noValidate
        className="flex flex-col gap-3.5 lg:gap-[18px]"
        aria-busy={pending}
      >
        <TextField
          id="signup-name"
          name="name"
          type="text"
          label={fields.name}
          autoComplete="name"
          required
          maxLength={80}
          error={fieldErrorOf(state, 'name')}
        />
        <TextField
          id="signup-email"
          name="email"
          type="email"
          label={fields.email}
          autoComplete="email"
          inputMode="email"
          placeholder={fields.emailPlaceholder}
          required
          error={fieldErrorOf(state, 'email')}
        />
        <PasswordField
          id="signup-password"
          name="password"
          label={fields.password}
          showLabel={fields.showPassword}
          hideLabel={fields.hidePassword}
          autoComplete="new-password"
          maxLength={72}
          required
          value={password}
          onChange={(event) => setPassword(event.target.value)}
          error={fieldErrorOf(state, 'password')}
          hintId="signup-password-rules"
          hint={
            <PasswordRulesChecklist
              id="signup-password-rules"
              rules={rules}
              metLabel={authCopy.passwordRules.met}
              pendingLabel={authCopy.passwordRules.pending}
            />
          }
        />
        <div className="flex flex-col gap-1.5">
          <label className="flex cursor-pointer items-start gap-2.5 text-sm text-ink-soft">
            <Checkbox
              name="terms"
              required
              aria-invalid={termsError === undefined ? undefined : true}
              aria-describedby={termsError === undefined ? undefined : 'signup-terms-error'}
            />
            <span>
              {signup.termsPrefix}{' '}
              <span className="font-medium text-primary">{signup.termsLink}</span>{' '}
              {signup.termsJoin}{' '}
              <span className="font-medium text-primary">{signup.privacyLink}</span>
            </span>
          </label>
          <FieldError id="signup-terms-error" message={termsError} />
        </div>
        <SubmitButton pending={pending}>
          {signup.submit}
          {pending ? null : <ArrowRightIcon />}
        </SubmitButton>
      </form>
    </AuthFormLayout>
  )
}

export function SignupForm() {
  const [attempt, setAttempt] = useState(0)
  return <SignupAttempt key={attempt} onRestart={() => setAttempt((current) => current + 1)} />
}
