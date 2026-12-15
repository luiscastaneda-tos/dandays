'use client'

import { Button } from '@/components/atoms/Button'
import { MailIcon } from '@/components/atoms/icons'
import { SubmitButton } from '@/components/molecules/SubmitButton'
import {
  StatusActions,
  StatusIcon,
  StatusNote,
  StatusPanel,
  StatusText,
} from '@/components/molecules/StatusPanel'
import { StatusTitle } from '@/components/molecules/StatusTitle'
import { resendConfirmationAction } from '@/features/auth/actions'
import { authCopy } from '@/features/auth/copy'
import { useFormAction } from '@/hooks/useFormAction'

const { confirmEmail } = authCopy

export function ConfirmEmailStatus({
  email,
  onUseOtherEmail,
}: {
  email: string
  onUseOtherEmail: () => void
}) {
  const { pending, submit } = useFormAction(resendConfirmationAction, {
    successMessage: confirmEmail.resent,
  })

  return (
    <StatusPanel labelledBy="confirm-email-title">
      <StatusIcon tone="brand">
        <MailIcon size={26} />
      </StatusIcon>
      <StatusTitle id="confirm-email-title">{confirmEmail.title}</StatusTitle>
      <StatusText>
        {confirmEmail.sentTo} <strong>{email}</strong>
        {confirmEmail.sentToEnd}
      </StatusText>
      <StatusNote>{confirmEmail.spamHint}</StatusNote>
      <StatusActions>
        <form onSubmit={submit} className="flex flex-col">
          <input type="hidden" name="email" value={email} />
          <SubmitButton variant="secondary" pending={pending}>
            {confirmEmail.resend}
          </SubmitButton>
        </form>
        <Button variant="ghost" onClick={onUseOtherEmail} className="self-center">
          {confirmEmail.useOtherEmail}
        </Button>
      </StatusActions>
    </StatusPanel>
  )
}
