import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { failure } from '@/lib/action-result'
import { appCopy } from '@/lib/app-copy'
import { authCopy } from '@/features/auth/copy'
import { ToastProvider } from '@/providers/ToastProvider'

const { loginActionMock } = vi.hoisted(() => ({
  loginActionMock: vi.fn(),
}))

vi.mock('@/features/auth/actions', () => ({
  loginAction: loginActionMock,
}))

import { LoginForm } from '@/features/auth/components/LoginForm'

function renderLoginForm() {
  return render(
    <ToastProvider dismissLabel={appCopy.toastDismiss} regionLabel={appCopy.toastRegion}>
      <LoginForm />
    </ToastProvider>,
  )
}

beforeEach(() => {
  loginActionMock.mockReset()
})

describe('LoginForm', () => {
  it('displays field errors linked via aria-invalid and aria-describedby', async () => {
    const user = userEvent.setup()
    loginActionMock.mockResolvedValue(
      failure(appCopy.validation.checkFields, {
        email: [authCopy.validation.emailInvalid],
        password: [authCopy.validation.passwordRequired],
      }),
    )
    renderLoginForm()

    await user.click(screen.getByRole('button', { name: authCopy.login.submit }))

    const emailInput = screen.getByLabelText(authCopy.fields.email)
    const passwordInput = screen.getByLabelText(authCopy.fields.password)
    expect(await screen.findByText(authCopy.validation.emailInvalid)).toBeInTheDocument()
    expect(screen.getByText(authCopy.validation.passwordRequired)).toBeInTheDocument()
    expect(emailInput).toHaveAttribute('aria-invalid', 'true')
    expect(emailInput).toHaveAttribute('aria-describedby', 'login-email-error')
    expect(passwordInput).toHaveAttribute('aria-invalid', 'true')
    expect(passwordInput).toHaveAttribute('aria-describedby', 'login-password-error')
  })

  it('shows toast for general credential errors while keeping the typed email', async () => {
    const user = userEvent.setup()
    loginActionMock.mockResolvedValue(failure(authCopy.errors.invalidCredentials))
    renderLoginForm()

    const emailInput = screen.getByLabelText(authCopy.fields.email)
    await user.type(emailInput, 'ana@correo.com')
    await user.type(screen.getByLabelText(authCopy.fields.password), 'malclave')
    await user.click(screen.getByRole('button', { name: authCopy.login.submit }))

    expect(await screen.findByText(authCopy.errors.invalidCredentials)).toBeInTheDocument()
    expect(emailInput).toHaveValue('ana@correo.com')
  })

  it('toggles password visibility and updates button aria-label', async () => {
    const user = userEvent.setup()
    renderLoginForm()

    const passwordInput = screen.getByLabelText(authCopy.fields.password)
    expect(passwordInput).toHaveAttribute('type', 'password')

    await user.click(screen.getByRole('button', { name: authCopy.fields.showPassword }))
    expect(passwordInput).toHaveAttribute('type', 'text')

    await user.click(screen.getByRole('button', { name: authCopy.fields.hidePassword }))
    expect(passwordInput).toHaveAttribute('type', 'password')
  })
})
