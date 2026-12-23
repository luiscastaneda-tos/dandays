'use client'

import { Button } from '@/components/atoms/Button'
import { Modal } from '@/components/molecules/Modal'
import { TextField } from '@/components/molecules/TextField'
import { notificationsCopy } from '@/features/notifications/copy'
import type { SentEmailInvitationItem } from '@/features/notifications/types'

type ResendEmailInvitationModalProps = {
  target: SentEmailInvitationItem | null
  emailInput: string
  error: string | null
  busy: boolean
  onEmailChange: (value: string) => void
  onSubmit: () => void
  onClose: () => void
}

const RESEND_EMAIL_INPUT_ID = 'sent-resend-email-input'
const RESEND_EMAIL_HINT_ID = 'sent-resend-email-hint'

export function ResendEmailInvitationModal({
  target,
  emailInput,
  error,
  busy,
  onEmailChange,
  onSubmit,
  onClose,
}: ResendEmailInvitationModalProps) {
  const { sent } = notificationsCopy
  const targetNickname = target?.person?.nickname?.trim() ?? ''
  const title =
    targetNickname !== ''
      ? sent.resendModalTitleWithPerson(targetNickname)
      : sent.resendModalTitlePlain
  const emailLabel =
    targetNickname !== ''
      ? sent.resendModalEmailLabelWithPerson(targetNickname)
      : sent.resendModalEmailLabelPlain
  const emailHint = target?.emailHint ?? null

  return (
    <Modal
      open={target !== null}
      title={title}
      closeLabel={sent.resendModalClose}
      onClose={onClose}
      busy={busy}
      size="sm"
    >
      <form
        onSubmit={(event) => {
          event.preventDefault()
          onSubmit()
        }}
        className="flex flex-col gap-4"
      >
        <p className="m-0 text-sm leading-relaxed text-ink-soft">{sent.resendModalDescription}</p>
        <TextField
          id={RESEND_EMAIL_INPUT_ID}
          type="email"
          autoComplete="email"
          autoFocus
          label={emailLabel}
          placeholder={sent.resendModalEmailPlaceholder}
          value={emailInput}
          onChange={(event) => onEmailChange(event.target.value)}
          error={error ?? undefined}
          hintId={emailHint !== null ? RESEND_EMAIL_HINT_ID : undefined}
          hint={
            emailHint !== null ? (
              <p id={RESEND_EMAIL_HINT_ID} className="m-0 text-xs text-muted">
                {sent.resendModalHint(emailHint)}
              </p>
            ) : undefined
          }
          disabled={busy}
        />
        <div className="flex flex-wrap justify-end gap-2.5 pt-2">
          <Button variant="secondary" size="sm" disabled={busy} onClick={onClose}>
            {sent.resendModalCancel}
          </Button>
          <Button type="submit" size="sm" loading={busy} disabled={emailInput.trim() === ''}>
            {sent.resendModalSubmit}
          </Button>
        </div>
      </form>
    </Modal>
  )
}
