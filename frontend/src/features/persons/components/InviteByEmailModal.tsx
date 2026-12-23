'use client'

import { useState, type FormEvent } from 'react'
import { Button } from '@/components/atoms/Button'
import { Spinner } from '@/components/atoms/Spinner'
import { Modal } from '@/components/molecules/Modal'
import { TextField } from '@/components/molecules/TextField'
import { appCopy } from '@/lib/app-copy'
import { personsCopy } from '@/features/persons/copy'
import { sendEmailInvitationAction } from '@/features/persons/link-actions'
import { useProfile } from '@/providers/ProfileProvider'
import { useToast } from '@/providers/ToastProvider'

type InviteByEmailModalProps = {
  open: boolean
  personId?: string
  personName: string
  onClose: () => void
}

export function InviteByEmailModal({
  open,
  personId,
  personName,
  onClose,
}: InviteByEmailModalProps) {
  const profile = useProfile()
  const toast = useToast()
  const { inviteEmailModal, form, toasts } = personsCopy
  const [email, setEmail] = useState('')
  const [fieldError, setFieldError] = useState<string | null>(null)
  const [sending, setSending] = useState(false)

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (sending) {
      return
    }
    setFieldError(null)
    setSending(true)
    try {
      const result = await sendEmailInvitationAction(email, personId)
      if (!result.ok) {
        const emailErr = result.error.fieldErrors?.email?.[0] ?? null
        if (emailErr !== null) {
          setFieldError(emailErr)
        } else {
          toast.error(result.error.message)
        }
        return
      }
      toast.success(toasts.emailInviteSent(result.data))
      onClose()
    } catch {
      toast.error(appCopy.errors.unexpected)
    } finally {
      setSending(false)
    }
  }

  return (
    <Modal
      open={open}
      busy={sending}
      title={inviteEmailModal.title(personName)}
      closeLabel={form.closeModal}
      onClose={onClose}
      size="sm"
    >
      <form onSubmit={(event) => void handleSubmit(event)} className="flex flex-col gap-4">
        <p className="m-0 text-sm text-muted">{inviteEmailModal.subtitle}</p>

        <TextField
          id="invite-email-input"
          label={inviteEmailModal.emailLabel}
          type="email"
          autoComplete="email"
          placeholder={inviteEmailModal.emailPlaceholder}
          value={email}
          disabled={sending}
          error={fieldError ?? undefined}
          onChange={(event) => {
            setEmail(event.target.value)
            if (fieldError !== null) {
              setFieldError(null)
            }
          }}
        />

        <div className="rounded-2xl border border-line-soft bg-canvas p-3.5">
          <p className="m-0 text-[10px] font-semibold tracking-wider text-muted uppercase">
            {inviteEmailModal.previewLabel}
          </p>
          <p className="mt-1.5 mb-0.5 text-sm font-semibold text-ink">
            {inviteEmailModal.previewTitle(profile.displayName)}
          </p>
          <p className="m-0 text-xs text-muted">{inviteEmailModal.previewBody}</p>
        </div>

        <div className="flex items-center justify-end gap-2.5 border-t border-divider-soft pt-4">
          <Button type="button" variant="secondary" size="sm" disabled={sending} onClick={onClose}>
            {inviteEmailModal.cancel}
          </Button>
          <Button type="submit" size="sm" disabled={sending || email.trim() === ''}>
            {sending ? <Spinner size={15} /> : null}
            {inviteEmailModal.sendButton}
          </Button>
        </div>
      </form>
    </Modal>
  )
}
