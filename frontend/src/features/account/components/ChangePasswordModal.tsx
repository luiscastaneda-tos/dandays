'use client'

import { useReducer, type FormEvent } from 'react'
import { Button } from '@/components/atoms/Button'
import { CheckIcon } from '@/components/atoms/icons'
import { UnstyledButton } from '@/components/atoms/UnstyledButton'
import { InlineAlert } from '@/components/molecules/InlineAlert'
import { Modal } from '@/components/molecules/Modal'
import { PasswordField } from '@/components/molecules/PasswordField'
import { PasswordRulesChecklist } from '@/components/molecules/PasswordRulesChecklist'
import { accountCopy } from '@/features/account/copy'
import {
  changePasswordReducer,
  INITIAL_CHANGE_PASSWORD_STATE,
} from '@/features/account/hooks/changePassword.reducer'
import {
  changePasswordAction,
  sendRecoveryFromSecurityAction,
} from '@/features/account/security-actions'
import { usePasswordRules } from '@/hooks/usePasswordRules'
import { callServerAction } from '@/lib/action-result'
import { PASSWORD_MAX_LENGTH, passwordRulesCopy } from '@/lib/password-rules'

const copy = accountCopy.security.password
const common = accountCopy.common

type ChangePasswordModalProps = {
  open: boolean
  onClose: () => void
}

export function ChangePasswordModal({ open, onClose }: ChangePasswordModalProps) {
  const [state, dispatch] = useReducer(changePasswordReducer, INITIAL_CHANGE_PASSWORD_STATE)
  const { password, setPassword, rules } = usePasswordRules()

  const allRulesMet = rules.every((rule) => rule.met)
  const matches = state.confirmation !== '' && state.confirmation === password
  const canSubmit = state.currentPassword.length > 0 && allRulesMet && matches && !state.submitting

  function handleClose() {
    if (state.submitting) {
      return
    }
    setPassword('')
    dispatch({ type: 'reset' })
    onClose()
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!canSubmit) {
      return
    }
    dispatch({ type: 'submit_start' })
    const formData = new FormData()
    formData.set('currentPassword', state.currentPassword)
    formData.set('password', password)
    formData.set('confirmation', state.confirmation)
    const result = await callServerAction(() => changePasswordAction(formData))
    if (result.ok) {
      dispatch({ type: 'submit_success' })
      return
    }
    dispatch({
      type: 'submit_error',
      error: result.error.message,
      fieldErrors: result.error.fieldErrors ?? null,
    })
  }

  async function handleSendRecovery() {
    if (state.recoveryStatus === 'sending') {
      return
    }
    dispatch({ type: 'recovery_start' })
    const result = await callServerAction(() => sendRecoveryFromSecurityAction())
    if (result.ok) {
      dispatch({
        type: 'recovery_sent',
        message: `${copy.forgotSentPrefix}${result.data.email}${copy.forgotSentSuffix}`,
      })
      return
    }
    dispatch({ type: 'recovery_error', message: result.error.message })
  }

  if (state.saved) {
    return (
      <Modal
        open={open}
        ariaLabel={copy.savedTitle}
        closeLabel={common.closeModal}
        onClose={handleClose}
        size="sm"
      >
        <div className="flex flex-col items-center gap-4 py-3 text-center">
          <span className="inline-flex size-12 items-center justify-center rounded-full bg-success-soft text-success">
            <CheckIcon size={24} />
          </span>
          <h2 className="m-0 font-serif text-[26px] leading-tight font-medium tracking-[-0.015em] text-ink">
            {copy.savedTitle}
          </h2>
          <p className="m-0 max-w-[300px] text-[15px] leading-relaxed text-ink-soft">
            {copy.savedText}
          </p>
          <Button variant="primary" size="md" onClick={handleClose} className="mt-2 min-w-[140px]">
            {copy.savedCta}
          </Button>
        </div>
      </Modal>
    )
  }

  return (
    <Modal
      open={open}
      title={copy.modalTitle}
      closeLabel={common.closeModal}
      onClose={handleClose}
      busy={state.submitting}
      size="sm"
    >
      <form
        onSubmit={(event) => {
          void handleSubmit(event)
        }}
        noValidate
        aria-busy={state.submitting}
        className="flex flex-col gap-4"
      >
        <p className="m-0 text-sm leading-relaxed text-muted">{copy.modalSubtitle}</p>

        {state.formError === null ? null : (
          <InlineAlert tone="danger">{state.formError}</InlineAlert>
        )}

        <div className="flex flex-col gap-1.5">
          <PasswordField
            id="security-current-password"
            name="currentPassword"
            label={copy.currentLabel}
            placeholder={copy.currentPlaceholder}
            showLabel={copy.showPassword}
            hideLabel={copy.hidePassword}
            autoComplete="current-password"
            required
            value={state.currentPassword}
            onChange={(event) => dispatch({ type: 'set_current', value: event.target.value })}
            error={state.fieldErrors?.currentPassword?.[0]}
          />
          <UnstyledButton
            onClick={() => {
              void handleSendRecovery()
            }}
            disabled={state.submitting || state.recoveryStatus === 'sending'}
            className="self-start text-[13px] font-medium text-primary hover:underline disabled:opacity-60"
          >
            {state.recoveryStatus === 'sending' ? copy.forgotSending : copy.forgotCurrent}
          </UnstyledButton>
          {state.recoveryMessage === null ? null : (
            <InlineAlert tone={state.recoveryStatus === 'sent' ? 'brand' : 'danger'}>
              {state.recoveryMessage}
            </InlineAlert>
          )}
        </div>

        <PasswordField
          id="security-new-password"
          name="password"
          label={copy.newLabel}
          placeholder={copy.newPlaceholder}
          showLabel={copy.showPassword}
          hideLabel={copy.hidePassword}
          autoComplete="new-password"
          maxLength={PASSWORD_MAX_LENGTH}
          required
          value={password}
          onChange={(event) => {
            setPassword(event.target.value)
            dispatch({ type: 'clear_password_errors' })
          }}
          error={state.fieldErrors?.password?.[0]}
          hintId="security-password-rules"
          hint={
            <PasswordRulesChecklist
              id="security-password-rules"
              rules={rules}
              metLabel={passwordRulesCopy.met}
              pendingLabel={passwordRulesCopy.pending}
              matchRule={{ label: passwordRulesCopy.match, met: matches }}
            />
          }
        />

        <PasswordField
          id="security-confirm-password"
          name="confirmation"
          label={copy.confirmLabel}
          placeholder={copy.confirmPlaceholder}
          showLabel={copy.showPassword}
          hideLabel={copy.hidePassword}
          autoComplete="new-password"
          maxLength={PASSWORD_MAX_LENGTH}
          required
          value={state.confirmation}
          onChange={(event) => dispatch({ type: 'set_confirmation', value: event.target.value })}
          error={state.fieldErrors?.confirmation?.[0]}
        />

        <div className="mt-2 flex flex-wrap justify-end gap-2.5">
          <Button
            type="button"
            variant="secondary"
            size="sm"
            onClick={handleClose}
            disabled={state.submitting}
          >
            {common.cancel}
          </Button>
          <Button
            type="submit"
            variant="primary"
            size="sm"
            loading={state.submitting}
            disabled={!canSubmit}
          >
            {copy.submit}
          </Button>
        </div>
      </form>
    </Modal>
  )
}
