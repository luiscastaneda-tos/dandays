import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { useFormAction, type FormAction } from '@/hooks/useFormAction'
import { failure, fieldErrorOf, success } from '@/lib/action-result'
import { appCopy } from '@/lib/app-copy'
import { ToastProvider } from '@/providers/ToastProvider'

function TestHarness({
  action,
  successMessage,
}: {
  action: FormAction<null>
  successMessage?: string
}) {
  const { state, pending, submit } = useFormAction(action, { successMessage })
  const emailError = fieldErrorOf(state, 'email')

  return (
    <form onSubmit={submit} noValidate>
      <input
        name="email"
        aria-label="Correo"
        aria-invalid={emailError === undefined ? undefined : true}
      />
      {emailError === undefined ? null : <p>{emailError}</p>}
      <button type="submit" disabled={pending}>
        Enviar
      </button>
    </form>
  )
}

function renderForm(action: FormAction<null>, successMessage?: string) {
  return render(
    <ToastProvider dismissLabel={appCopy.toastDismiss} regionLabel={appCopy.toastRegion}>
      <TestHarness action={action} successMessage={successMessage} />
    </ToastProvider>,
  )
}

describe('useFormAction', () => {
  it('shows error toast and preserves input values on general failure or empty fieldErrors', async () => {
    const user = userEvent.setup()
    const action = vi
      .fn<FormAction<null>>()
      .mockResolvedValueOnce(failure('Credenciales incorrectas'))
      .mockResolvedValueOnce(failure('Revisa los campos', {}))
    renderForm(action)

    const input = screen.getByLabelText('Correo')
    await user.type(input, 'ana@correo.com')
    await user.click(screen.getByRole('button', { name: 'Enviar' }))

    expect(await screen.findByText('Credenciales incorrectas')).toBeInTheDocument()
    expect(input).toHaveValue('ana@correo.com')

    await user.click(screen.getByRole('button', { name: 'Enviar' }))
    expect(await screen.findByText('Revisa los campos')).toBeInTheDocument()
  })

  it('omits toast and focuses first invalid field when fieldErrors are returned', async () => {
    const user = userEvent.setup()
    const action = vi
      .fn<FormAction<null>>()
      .mockResolvedValue(failure('Revisa', { email: ['Correo inválido'] }))
    renderForm(action)

    await user.click(screen.getByRole('button', { name: 'Enviar' }))

    expect(await screen.findByText('Correo inválido')).toBeInTheDocument()
    expect(screen.queryByText('Revisa')).not.toBeInTheDocument()
    await waitFor(() => {
      expect(screen.getByLabelText('Correo')).toHaveFocus()
    })
  })

  it('shows success toast only when successMessage is configured', async () => {
    const user = userEvent.setup()
    const action = vi.fn<FormAction<null>>().mockResolvedValue(success(null))
    renderForm(action, 'Guardado con éxito')

    await user.click(screen.getByRole('button', { name: 'Enviar' }))

    expect(await screen.findByText('Guardado con éxito')).toBeInTheDocument()
  })

  it('shows unexpected toast and preserves input when the action throws a network error', async () => {
    const user = userEvent.setup()
    const action = vi.fn<FormAction<null>>().mockRejectedValue(new Error('Network offline'))
    renderForm(action)

    const input = screen.getByLabelText('Correo')
    await user.type(input, 'ana@correo.com')
    await user.click(screen.getByRole('button', { name: 'Enviar' }))

    expect(await screen.findByText(appCopy.errors.unexpected)).toBeInTheDocument()
    expect(input).toHaveValue('ana@correo.com')
  })

  it('ignores duplicate submits while pending', async () => {
    const user = userEvent.setup()
    let resolveAction: ((value: ReturnType<typeof success<null>>) => void) | undefined
    const action = vi.fn<FormAction<null>>(
      () =>
        new Promise((resolve) => {
          resolveAction = resolve
        }),
    )
    renderForm(action)

    const input = screen.getByLabelText('Correo')
    await user.type(input, 'ana@correo.com{enter}')
    await user.type(input, '{enter}')

    expect(action).toHaveBeenCalledTimes(1)
    resolveAction?.(success(null))
    await waitFor(() => {
      expect(screen.getByRole('button', { name: 'Enviar' })).toBeEnabled()
    })
  })
})
