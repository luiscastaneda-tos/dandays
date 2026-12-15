import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { failure, success } from '@/lib/action-result'
import { appCopy } from '@/lib/app-copy'
import { authCopy } from '@/features/auth/copy'
import { ToastProvider } from '@/providers/ToastProvider'

const { requestPasswordResetActionMock } = vi.hoisted(() => ({
  requestPasswordResetActionMock: vi.fn(),
}))

vi.mock('@/features/auth/actions', () => ({
  requestPasswordResetAction: requestPasswordResetActionMock,
}))

import { ResetRequestForm } from '@/features/auth/components/ResetRequestForm'

function renderResetForm() {
  return render(
    <ToastProvider dismissLabel={appCopy.toastDismiss} regionLabel={appCopy.toastRegion}>
      <ResetRequestForm />
    </ToastProvider>,
  )
}

beforeEach(() => {
  requestPasswordResetActionMock.mockReset()
})

describe('ResetRequestForm', () => {
  it('shows validation error on email, then transitions to CheckEmailStatus and supports resending', async () => {
    const user = userEvent.setup()
    requestPasswordResetActionMock
      .mockResolvedValueOnce(
        failure(appCopy.validation.checkFields, { email: [authCopy.validation.emailInvalid] }),
      )
      .mockResolvedValueOnce(success({ email: 'ana@correo.com' }))
      .mockResolvedValueOnce(success({ email: 'ana@correo.com' }))
    renderResetForm()

    await user.click(screen.getByRole('button', { name: authCopy.resetRequest.submit }))
    expect(await screen.findByText(authCopy.validation.emailInvalid)).toBeInTheDocument()

    await user.type(screen.getByLabelText(authCopy.fields.email), 'ana@correo.com')
    await user.click(screen.getByRole('button', { name: authCopy.resetRequest.submit }))

    expect(
      await screen.findByRole('heading', { name: authCopy.checkEmail.title }),
    ).toBeInTheDocument()
    expect(screen.getByText('ana@correo.com')).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: authCopy.checkEmail.resend }))
    expect(await screen.findByText(authCopy.checkEmail.resent)).toBeInTheDocument()
    const resendFormData = requestPasswordResetActionMock.mock.calls[2]?.[1] as FormData
    expect(resendFormData.get('email')).toBe('ana@correo.com')
  })
})
