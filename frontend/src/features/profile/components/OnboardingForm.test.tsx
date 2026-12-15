import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { failure, success } from '@/lib/action-result'
import { appCopy } from '@/lib/app-copy'
import { profileCopy } from '@/features/profile/copy'
import { ToastProvider } from '@/providers/ToastProvider'

const { submitOnboardingMock, checkUsernameAvailabilityActionMock } = vi.hoisted(() => ({
  submitOnboardingMock: vi.fn(),
  checkUsernameAvailabilityActionMock: vi.fn(),
}))

vi.mock('@/features/profile/submitOnboarding', () => ({
  submitOnboarding: submitOnboardingMock,
}))

vi.mock('@/features/profile/actions', () => ({
  checkUsernameAvailabilityAction: checkUsernameAvailabilityActionMock,
}))

import { OnboardingForm } from '@/features/profile/components/OnboardingForm'

function renderOnboardingForm(suggestedDisplayName = 'Ana Ruiz') {
  return render(
    <ToastProvider dismissLabel={appCopy.toastDismiss} regionLabel={appCopy.toastRegion}>
      <OnboardingForm suggestedDisplayName={suggestedDisplayName} />
    </ToastProvider>,
  )
}

beforeEach(() => {
  submitOnboardingMock.mockReset()
  checkUsernameAvailabilityActionMock.mockReset()
  vi.stubGlobal(
    'URL',
    Object.assign(URL, {
      createObjectURL: vi.fn(() => 'blob:avatar-preview'),
      revokeObjectURL: vi.fn(),
    }),
  )
})

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('OnboardingForm', () => {
  it('prefills displayName with live initials and updates them as the user types', async () => {
    const user = userEvent.setup()
    renderOnboardingForm('Ana Ruiz')

    const displayNameInput = screen.getByLabelText(profileCopy.fields.displayName)
    expect(displayNameInput).toHaveValue('Ana Ruiz')
    expect(screen.getByText('AR')).toBeInTheDocument()

    await user.clear(displayNameInput)
    await user.type(displayNameInput, 'Carlos Mena')
    expect(screen.getByText('CM')).toBeInTheDocument()
  })

  it('allows selecting and removing an avatar preview while restoring initials', async () => {
    const user = userEvent.setup()
    renderOnboardingForm('Ana Ruiz')

    const fileInput = screen.getByLabelText(profileCopy.fields.avatarUpload)
    const file = new File(['photo'], 'ana.webp', { type: 'image/webp' })

    await user.upload(fileInput, file)

    expect(screen.getByRole('img', { name: profileCopy.fields.avatarAlt })).toHaveAttribute(
      'src',
      'blob:avatar-preview',
    )
    expect(screen.getByText(profileCopy.fields.avatarChange)).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: profileCopy.fields.avatarRemove }))

    expect(screen.queryByRole('img')).not.toBeInTheDocument()
    expect(screen.getByText('AR')).toBeInTheDocument()
    expect(screen.getByText(profileCopy.fields.avatarUpload)).toBeInTheDocument()
  })

  it('clears a stale server username error once the user edits the username and submits via submitOnboarding', async () => {
    const user = userEvent.setup()
    checkUsernameAvailabilityActionMock.mockResolvedValue({ available: true, suggestions: [] })
    submitOnboardingMock.mockResolvedValueOnce(
      failure(appCopy.validation.checkFields, {
        username: [profileCopy.validation.usernameTaken],
      }),
    )
    renderOnboardingForm('Ana Ruiz')

    const usernameInput = screen.getByLabelText(profileCopy.fields.username)
    await user.type(usernameInput, 'ana.ruiz')
    await user.click(screen.getByRole('button', { name: profileCopy.onboarding.submit }))

    expect(await screen.findByText(profileCopy.validation.usernameTaken)).toBeInTheDocument()

    await user.type(usernameInput, '2')
    expect(screen.queryByText(profileCopy.validation.usernameTaken)).not.toBeInTheDocument()
    expect(await screen.findByText(profileCopy.availability.available)).toBeInTheDocument()

    submitOnboardingMock.mockResolvedValueOnce(success(null))
    await user.click(screen.getByRole('button', { name: profileCopy.onboarding.submit }))
    expect(submitOnboardingMock).toHaveBeenCalledTimes(2)
  })
})
