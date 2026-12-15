import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { success } from '@/lib/action-result'
import type { CurrentProfile } from '@/lib/api/me'
import { appCopy } from '@/lib/app-copy'
import { profileCopy } from '@/features/profile/copy'
import { ProfileProvider } from '@/providers/ProfileProvider'
import { ToastProvider } from '@/providers/ToastProvider'

const { routerMock, updateProfileActionMock, checkUsernameAvailabilityActionMock } = vi.hoisted(
  () => ({
    routerMock: {
      push: vi.fn(),
      back: vi.fn(),
      refresh: vi.fn(),
    },
    updateProfileActionMock: vi.fn(),
    checkUsernameAvailabilityActionMock: vi.fn(),
  }),
)

vi.mock('next/navigation', () => ({
  useRouter: () => routerMock,
}))

vi.mock('@/features/profile/actions', () => ({
  updateProfileAction: updateProfileActionMock,
  checkUsernameAvailabilityAction: checkUsernameAvailabilityActionMock,
  requestAvatarUploadAction: vi.fn(),
}))

import { MyProfileView } from '@/features/profile/components/MyProfileView'

const sampleProfile: CurrentProfile = {
  id: 'u-1',
  username: 'ana.ruiz',
  displayName: 'Ana Ruiz',
  avatarUrl: null,
  createdAt: '2025-03-04T18:20:00.000Z',
  account: {
    id: 'acc-1',
    name: 'Ana Ruiz',
    plan: { key: 'free', name: 'Gratis' },
    storage: { usedBytes: 335544320, limitBytes: 1073741824 },
  },
}

beforeEach(() => {
  routerMock.push.mockReset()
  routerMock.back.mockReset()
  routerMock.refresh.mockReset()
  updateProfileActionMock.mockReset()
  checkUsernameAvailabilityActionMock.mockReset()
})

describe('MyProfileView', () => {
  it('updates live preview, saves name without confirmation dialog, and shows masked email and member date', async () => {
    const user = userEvent.setup()
    updateProfileActionMock.mockResolvedValueOnce(
      success({ ...sampleProfile, displayName: 'Ana Ruiz Morales' }),
    )

    render(
      <ToastProvider dismissLabel={appCopy.toastDismiss} regionLabel={appCopy.toastRegion}>
        <ProfileProvider profile={sampleProfile}>
          <MyProfileView maskedEmail="an••••@correo.com" />
        </ProfileProvider>
      </ToastProvider>,
    )

    expect(screen.getByText('an••••@correo.com')).toBeInTheDocument()
    expect(screen.getByText('En Dandays desde marzo de 2025')).toBeInTheDocument()

    const nameInput = screen.getByLabelText(profileCopy.fields.displayName)
    await user.clear(nameInput)
    await user.type(nameInput, 'Ana Ruiz Morales')

    expect(screen.getByText('Ana Ruiz Morales')).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: profileCopy.edit.save }))

    expect(updateProfileActionMock).toHaveBeenCalledWith({ displayName: 'Ana Ruiz Morales' })
    expect(routerMock.refresh).toHaveBeenCalled()
  })

  it('asks for confirmation before changing username and lets the user apply a suggestion chip', async () => {
    const user = userEvent.setup()
    checkUsernameAvailabilityActionMock
      .mockResolvedValueOnce({ available: false, suggestions: ['ana.ruiz.m'] })
      .mockResolvedValueOnce({ available: true, suggestions: [] })
    updateProfileActionMock.mockResolvedValueOnce(
      success({ ...sampleProfile, username: 'ana.ruiz.m' }),
    )

    render(
      <ToastProvider dismissLabel={appCopy.toastDismiss} regionLabel={appCopy.toastRegion}>
        <ProfileProvider profile={sampleProfile}>
          <MyProfileView maskedEmail="an••••@correo.com" />
        </ProfileProvider>
      </ToastProvider>,
    )

    const usernameInput = screen.getByLabelText(profileCopy.fields.usernameShort)
    await user.clear(usernameInput)
    await user.type(usernameInput, 'ana.ocupada')

    const suggestionChip = await screen.findByRole('button', { name: '@ana.ruiz.m' })
    await user.click(suggestionChip)

    await screen.findByText(profileCopy.availability.available)

    await user.click(screen.getByRole('button', { name: profileCopy.edit.save }))

    expect(
      screen.getByRole('heading', { name: profileCopy.edit.confirmUsernameTitle('ana.ruiz.m') }),
    ).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: profileCopy.edit.confirmUsernameSubmit }))

    expect(updateProfileActionMock).toHaveBeenCalledWith({ username: 'ana.ruiz.m' })
    expect(routerMock.refresh).toHaveBeenCalled()
  })
})
