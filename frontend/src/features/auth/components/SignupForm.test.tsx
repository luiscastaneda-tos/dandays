import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { success } from '@/lib/action-result'
import { appCopy } from '@/lib/app-copy'
import { authCopy } from '@/features/auth/copy'
import { ToastProvider } from '@/providers/ToastProvider'

const { signupActionMock, resendConfirmationActionMock } = vi.hoisted(() => ({
  signupActionMock: vi.fn(),
  resendConfirmationActionMock: vi.fn(),
}))

vi.mock('@/features/auth/actions', () => ({
  signupAction: signupActionMock,
  resendConfirmationAction: resendConfirmationActionMock,
}))

import { SignupForm } from '@/features/auth/components/SignupForm'

function renderSignupForm() {
  return render(
    <ToastProvider dismissLabel={appCopy.toastDismiss} regionLabel={appCopy.toastRegion}>
      <SignupForm />
    </ToastProvider>,
  )
}

beforeEach(() => {
  signupActionMock.mockReset()
  resendConfirmationActionMock.mockReset()
})

describe('SignupForm', () => {
  it('updates password checklist in real time, transitions to ConfirmEmailStatus, resends and resets on other email', async () => {
    const user = userEvent.setup()
    signupActionMock.mockResolvedValue(
      success({ outcome: 'confirmation_sent', email: 'ana@correo.com' }),
    )
    resendConfirmationActionMock.mockResolvedValue(success({ email: 'ana@correo.com' }))
    renderSignupForm()

    expect(screen.getAllByText(authCopy.passwordRules.pending)).toHaveLength(3)

    await user.type(screen.getByLabelText(authCopy.fields.name), 'Ana Ruiz')
    await user.type(screen.getByLabelText(authCopy.fields.email), 'ana@correo.com')
    await user.type(screen.getByLabelText(authCopy.fields.password), 'Password1')
    expect(screen.getAllByText(authCopy.passwordRules.met)).toHaveLength(3)

    await user.click(screen.getByRole('checkbox'))
    await user.click(screen.getByRole('button', { name: authCopy.signup.submit }))

    expect(
      await screen.findByRole('heading', { name: authCopy.confirmEmail.title }),
    ).toBeInTheDocument()
    expect(screen.getByText('ana@correo.com')).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: authCopy.confirmEmail.resend }))
    expect(await screen.findByText(authCopy.confirmEmail.resent)).toBeInTheDocument()
    const resendFormData = resendConfirmationActionMock.mock.calls[0]?.[1] as FormData
    expect(resendFormData.get('email')).toBe('ana@correo.com')

    await user.click(screen.getByRole('button', { name: authCopy.confirmEmail.useOtherEmail }))
    expect(await screen.findByRole('heading', { name: authCopy.signup.title })).toBeInTheDocument()
    expect(screen.getByLabelText(authCopy.fields.email)).toHaveValue('')
  })

  it('transitions to EmailTakenStatus when the email is already registered', async () => {
    const user = userEvent.setup()
    signupActionMock.mockResolvedValue(
      success({ outcome: 'already_registered', email: 'ana@correo.com' }),
    )
    renderSignupForm()

    await user.click(screen.getByRole('button', { name: authCopy.signup.submit }))

    expect(
      await screen.findByRole('heading', { name: authCopy.emailTaken.title }),
    ).toBeInTheDocument()
    expect(screen.getByRole('link', { name: authCopy.emailTaken.login })).toHaveAttribute(
      'href',
      '/entrar',
    )
    expect(screen.getByRole('link', { name: authCopy.emailTaken.reset })).toHaveAttribute(
      'href',
      '/restaurar-contrasena',
    )
  })
})
