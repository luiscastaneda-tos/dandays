import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { failure, success } from '@/lib/action-result'
import { appCopy } from '@/lib/app-copy'
import { authCopy } from '@/features/auth/copy'
import { ToastProvider } from '@/providers/ToastProvider'

const { updatePasswordActionMock } = vi.hoisted(() => ({
  updatePasswordActionMock: vi.fn(),
}))

vi.mock('@/features/auth/actions', () => ({
  updatePasswordAction: updatePasswordActionMock,
}))

import { NewPasswordForm } from '@/features/auth/components/NewPasswordForm'

function renderNewPasswordForm() {
  return render(
    <ToastProvider dismissLabel={appCopy.toastDismiss} regionLabel={appCopy.toastRegion}>
      <NewPasswordForm />
    </ToastProvider>,
  )
}

beforeEach(() => {
  updatePasswordActionMock.mockReset()
})

describe('NewPasswordForm', () => {
  it('shows match indicator only when confirmation is non-empty and equals password', async () => {
    const user = userEvent.setup()
    renderNewPasswordForm()

    expect(screen.queryByText(authCopy.passwordRules.match)).not.toBeInTheDocument()

    await user.type(screen.getByLabelText(authCopy.fields.newPassword), 'Password1')
    expect(screen.queryByText(authCopy.passwordRules.match)).not.toBeInTheDocument()

    await user.type(screen.getByLabelText(authCopy.fields.confirmPassword), 'Password2')
    expect(screen.queryByText(authCopy.passwordRules.match)).not.toBeInTheDocument()

    await user.clear(screen.getByLabelText(authCopy.fields.confirmPassword))
    await user.type(screen.getByLabelText(authCopy.fields.confirmPassword), 'Password1')
    expect(screen.getByText(authCopy.passwordRules.match)).toBeInTheDocument()
  })

  it('displays field error and transitions to PasswordSavedStatus on success', async () => {
    const user = userEvent.setup()
    updatePasswordActionMock
      .mockResolvedValueOnce(
        failure(appCopy.validation.checkFields, {
          confirmation: [authCopy.validation.passwordMismatch],
        }),
      )
      .mockResolvedValueOnce(success(null))
    renderNewPasswordForm()

    await user.click(screen.getByRole('button', { name: authCopy.newPassword.submit }))
    expect(await screen.findByText(authCopy.validation.passwordMismatch)).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: authCopy.newPassword.submit }))
    expect(
      await screen.findByRole('heading', { name: authCopy.passwordSaved.title }),
    ).toBeInTheDocument()
    expect(screen.getByRole('link', { name: authCopy.passwordSaved.cta })).toHaveAttribute(
      'href',
      '/',
    )
  })
})
