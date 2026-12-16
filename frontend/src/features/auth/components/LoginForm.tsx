'use client'

import { ArrowRightIcon } from '@/components/atoms/icons'
import { TextLink } from '@/components/atoms/Link'
import { PasswordField } from '@/components/molecules/PasswordField'
import { SubmitButton } from '@/components/molecules/SubmitButton'
import { TextField } from '@/components/molecules/TextField'
import { fieldErrorOf } from '@/lib/action-result'
import { routes } from '@/lib/routes'
import { loginAction } from '@/features/auth/actions'
import { authCopy } from '@/features/auth/copy'
import { useFormAction } from '@/hooks/useFormAction'

const { fields, login } = authCopy

export function LoginForm({ nextPath = null }: { nextPath?: string | null }) {
  const { state, pending, submit } = useFormAction(loginAction)

  return (
    <form onSubmit={submit} noValidate className="flex flex-col gap-4 lg:gap-5" aria-busy={pending}>
      {nextPath !== null ? <input type="hidden" name="next" value={nextPath} /> : null}
      <TextField
        id="login-email"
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
        id="login-password"
        name="password"
        label={fields.password}
        showLabel={fields.showPassword}
        hideLabel={fields.hidePassword}
        autoComplete="current-password"
        placeholder={fields.passwordPlaceholder}
        required
        error={fieldErrorOf(state, 'password')}
        labelAside={
          <TextLink href={routes.resetRequest} className="text-sm font-medium">
            {login.forgot}
          </TextLink>
        }
      />
      <SubmitButton pending={pending}>
        {login.submit}
        {pending ? null : <ArrowRightIcon />}
      </SubmitButton>
    </form>
  )
}
