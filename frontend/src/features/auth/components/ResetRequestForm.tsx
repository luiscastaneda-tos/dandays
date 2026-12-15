'use client'

import { ArrowLeftIcon, LockIcon, SendIcon } from '@/components/atoms/icons'
import { ActionLink } from '@/components/atoms/Link'
import {
  StatusActions,
  StatusIcon,
  StatusNote,
  StatusPanel,
  StatusText,
} from '@/components/molecules/StatusPanel'
import { StatusTitle } from '@/components/molecules/StatusTitle'
import { SubmitButton } from '@/components/molecules/SubmitButton'
import { TextField } from '@/components/molecules/TextField'
import { fieldErrorOf } from '@/lib/action-result'
import { routes } from '@/lib/routes'
import { requestPasswordResetAction } from '@/features/auth/actions'
import { authCopy } from '@/features/auth/copy'
import { useFormAction } from '@/hooks/useFormAction'

const { fields, resetRequest, checkEmail } = authCopy

function CheckEmailStatus({ email }: { email: string }) {
  const { pending, submit } = useFormAction(requestPasswordResetAction, {
    successMessage: checkEmail.resent,
  })

  return (
    <StatusPanel labelledBy="check-email-title">
      <StatusIcon tone="brand">
        <SendIcon size={26} />
      </StatusIcon>
      <StatusTitle id="check-email-title">{checkEmail.title}</StatusTitle>
      <StatusText>
        {checkEmail.textStart}
        <strong>{email}</strong>
        {checkEmail.textEnd}
      </StatusText>
      <StatusNote>{checkEmail.note}</StatusNote>
      <StatusActions>
        <form onSubmit={submit} className="flex flex-col">
          <input type="hidden" name="email" value={email} />
          <SubmitButton variant="secondary" pending={pending}>
            {checkEmail.resend}
          </SubmitButton>
        </form>
        <ActionLink href={routes.login} className="self-center">
          {checkEmail.back}
        </ActionLink>
      </StatusActions>
    </StatusPanel>
  )
}

export function ResetRequestForm() {
  const { state, pending, submit } = useFormAction(requestPasswordResetAction)

  if (state?.ok === true) {
    return <CheckEmailStatus email={state.data.email} />
  }

  return (
    <form
      onSubmit={submit}
      noValidate
      aria-labelledby="reset-title"
      aria-busy={pending}
      className="flex flex-1 flex-col gap-5 md:gap-[22px]"
    >
      <ActionLink href={routes.login} className="self-start">
        <ArrowLeftIcon />
        {resetRequest.back}
      </ActionLink>
      <StatusIcon tone="brand">
        <LockIcon size={26} />
      </StatusIcon>
      <div className="flex flex-col gap-2.5">
        <h1
          id="reset-title"
          className="m-0 font-serif text-[32px] leading-[1.05] font-medium tracking-[-0.02em] md:text-[40px]"
        >
          {resetRequest.title}
        </h1>
        <p className="m-0 text-[15px] text-ink-soft md:text-base">{resetRequest.text}</p>
      </div>
      <TextField
        id="reset-email"
        name="email"
        type="email"
        label={fields.email}
        autoComplete="email"
        inputMode="email"
        placeholder={fields.emailPlaceholder}
        required
        error={fieldErrorOf(state, 'email')}
      />
      <p className="m-0 text-sm text-muted md:order-last">{resetRequest.oauthHint}</p>
      <SubmitButton pending={pending} className="mt-auto md:mt-0">
        {resetRequest.submit}
      </SubmitButton>
    </form>
  )
}
