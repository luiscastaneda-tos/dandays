import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { failure, success } from '@/lib/action-result'
import { appCopy } from '@/lib/app-copy'
import { notificationsCopy } from '@/features/notifications/copy'
import type { SentInvitationsData } from '@/features/notifications/types'
import { NotificationsProvider } from '@/providers/NotificationsProvider'
import { ToastProvider } from '@/providers/ToastProvider'

const {
  getSentInvitationsActionMock,
  cancelSentLinkRequestActionMock,
  resendEmailInvitationActionMock,
  dismissEmailInvitationActionMock,
} = vi.hoisted(() => ({
  getSentInvitationsActionMock: vi.fn(),
  cancelSentLinkRequestActionMock: vi.fn(),
  resendEmailInvitationActionMock: vi.fn(),
  dismissEmailInvitationActionMock: vi.fn(),
}))

vi.mock('@/features/notifications/actions', () => ({
  getSentInvitationsAction: getSentInvitationsActionMock,
  cancelSentLinkRequestAction: cancelSentLinkRequestActionMock,
  resendEmailInvitationAction: resendEmailInvitationActionMock,
  dismissEmailInvitationAction: dismissEmailInvitationActionMock,
}))

import { SentInvitationsPanel } from '@/features/notifications/components/SentInvitationsPanel'

function renderPanel(initialData?: SentInvitationsData | null, onSentItemRemoved = vi.fn()) {
  return render(
    <ToastProvider dismissLabel={appCopy.toastDismiss} regionLabel={appCopy.toastRegion}>
      <NotificationsProvider fetchUnreadCount={() => Promise.resolve(0)}>
        <SentInvitationsPanel initialData={initialData} onSentItemRemoved={onSentItemRemoved} />
      </NotificationsProvider>
    </ToastProvider>,
  )
}

const sampleSent: SentInvitationsData = {
  linkRequests: [
    {
      id: 'lr-1',
      person: { id: 'p-1', nickname: 'Lupita' },
      toUser: {
        userId: 'u-1',
        displayName: 'Lupita Ruiz',
        username: 'lupitar',
        avatarUrl: null,
      },
      createdAt: new Date().toISOString(),
    },
  ],
  emailInvitations: [
    {
      id: 'ei-direct',
      emailHint: 't•••@correo.com',
      person: { id: 'p-2', nickname: 'Abuela Tere' },
      createdAt: new Date().toISOString(),
      canResendAt: null,
      needsEmailToResend: false,
    },
    {
      id: 'ei-locked',
      emailHint: 'a•••@correo.com',
      person: { id: 'p-3', nickname: 'Tío Beto' },
      createdAt: new Date().toISOString(),
      canResendAt: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString(),
      needsEmailToResend: false,
    },
    {
      id: 'ei-ask',
      emailHint: 'p•••@correo.com',
      person: { id: 'p-4', nickname: 'Pau' },
      createdAt: new Date().toISOString(),
      canResendAt: null,
      needsEmailToResend: true,
    },
  ],
  nextCursor: null,
}

beforeEach(() => {
  getSentInvitationsActionMock.mockReset()
  cancelSentLinkRequestActionMock.mockReset()
  resendEmailInvitationActionMock.mockReset()
  dismissEmailInvitationActionMock.mockReset()
})

describe('SentInvitationsPanel', () => {
  it('shows loading skeletons when initialData is undefined and renders loaded items', async () => {
    getSentInvitationsActionMock.mockResolvedValue(success(sampleSent))

    renderPanel(undefined)

    expect(screen.getByRole('status', { name: notificationsCopy.sent.loading })).toBeInTheDocument()

    expect(await screen.findByText('Lupita Ruiz')).toBeInTheDocument()
    expect(screen.getByText('@lupitar')).toBeInTheDocument()
    expect(screen.getByText('t•••@correo.com')).toBeInTheDocument()
    expect(screen.getByText(notificationsCopy.sent.pendingBadge)).toBeInTheDocument()
    expect(screen.getByText(/Podrás reenviar mañana a las/)).toBeInTheDocument()

    const resendButtons = screen.getAllByRole('button', {
      name: notificationsCopy.sent.resendAction,
    })
    expect(resendButtons[0]).toBeEnabled()
    expect(resendButtons[1]).toBeDisabled()
    expect(resendButtons[2]).toBeEnabled()
  })

  it('shows error state when initialData is null and retries on click', async () => {
    const user = userEvent.setup()
    getSentInvitationsActionMock.mockResolvedValue(
      success({ linkRequests: [], emailInvitations: [], nextCursor: null }),
    )

    renderPanel(null)

    expect(screen.getByText(notificationsCopy.sent.errorTitle)).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: notificationsCopy.sent.retry }))

    expect(await screen.findByText(notificationsCopy.sent.emptyTitle)).toBeInTheDocument()
    const personasLink = screen.getByRole('link', { name: notificationsCopy.sent.emptyCta })
    expect(personasLink).toHaveAttribute('href', '/personas')
  })

  it('cancels a pending link request after confirmation', async () => {
    const user = userEvent.setup()
    const onSentItemRemoved = vi.fn()
    cancelSentLinkRequestActionMock.mockResolvedValue(success(null))

    renderPanel(
      { linkRequests: sampleSent.linkRequests, emailInvitations: [], nextCursor: null },
      onSentItemRemoved,
    )

    await user.click(screen.getByRole('button', { name: notificationsCopy.sent.cancelAction }))
    expect(screen.getByText(notificationsCopy.sent.cancelLinkTitle('lupitar'))).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: notificationsCopy.sent.cancelLinkConfirm }))

    await waitFor(() => {
      expect(cancelSentLinkRequestActionMock).toHaveBeenCalledWith('p-1')
    })
    expect(onSentItemRemoved).toHaveBeenCalledTimes(1)
    expect(screen.getByText(notificationsCopy.sent.linkCanceledToast)).toBeInTheDocument()
    expect(screen.getByText(notificationsCopy.sent.emptyTitle)).toBeInTheDocument()
  })

  it('resends directly when needsEmailToResend is false and shows neutral toast', async () => {
    const user = userEvent.setup()
    resendEmailInvitationActionMock.mockResolvedValue({ ok: true })
    getSentInvitationsActionMock.mockResolvedValue(
      success({
        linkRequests: [],
        emailInvitations: [
          {
            ...sampleSent.emailInvitations[0]!,
            id: 'ei-new',
            canResendAt: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString(),
          },
        ],
        nextCursor: null,
      }),
    )

    renderPanel({
      linkRequests: [],
      emailInvitations: [sampleSent.emailInvitations[0]!],
      nextCursor: null,
    })

    await user.click(screen.getByRole('button', { name: notificationsCopy.sent.resendAction }))

    await waitFor(() => {
      expect(resendEmailInvitationActionMock).toHaveBeenCalledWith('ei-direct', undefined)
    })
    expect(screen.getByText(notificationsCopy.sent.emailResentToast)).toBeInTheDocument()
  })

  it('opens email confirmation modal when needsEmailToResend is true and handles VALIDATION_ERROR and 429', async () => {
    const user = userEvent.setup()
    resendEmailInvitationActionMock
      .mockResolvedValueOnce({
        ok: false,
        code: 'VALIDATION_ERROR',
        message: notificationsCopy.sent.emailMismatchError,
      })
      .mockResolvedValueOnce({
        ok: false,
        code: 'EMAIL_INVITATION_LIMIT_REACHED',
        message: notificationsCopy.sent.limitReachedError,
      })

    renderPanel({
      linkRequests: [],
      emailInvitations: [sampleSent.emailInvitations[2]!],
      nextCursor: null,
    })

    await user.click(screen.getByRole('button', { name: notificationsCopy.sent.resendAction }))

    expect(
      screen.getByText(notificationsCopy.sent.resendModalTitleWithPerson('Pau')),
    ).toBeInTheDocument()
    expect(
      screen.getByText(notificationsCopy.sent.resendModalHint('p•••@correo.com')),
    ).toBeInTheDocument()

    const input = screen.getByLabelText(
      notificationsCopy.sent.resendModalEmailLabelWithPerson('Pau'),
    )
    await user.type(input, 'otro@correo.com')
    await user.click(
      screen.getAllByRole('button', { name: notificationsCopy.sent.resendModalSubmit })[1]!,
    )

    expect(await screen.findByText(notificationsCopy.sent.emailMismatchError)).toBeInTheDocument()

    await user.clear(input)
    await user.type(input, 'pau@correo.com')
    await user.click(
      screen.getAllByRole('button', { name: notificationsCopy.sent.resendModalSubmit })[1]!,
    )

    await waitFor(() => {
      expect(resendEmailInvitationActionMock).toHaveBeenLastCalledWith('ei-ask', 'pau@correo.com')
    })
    expect(await screen.findByText(notificationsCopy.sent.limitReachedError)).toBeInTheDocument()
  })

  it('dismisses an email invitation after confirmation', async () => {
    const user = userEvent.setup()
    const onSentItemRemoved = vi.fn()
    dismissEmailInvitationActionMock.mockResolvedValue(success(null))

    renderPanel(
      {
        linkRequests: [],
        emailInvitations: [sampleSent.emailInvitations[0]!],
        nextCursor: null,
      },
      onSentItemRemoved,
    )

    await user.click(screen.getByRole('button', { name: notificationsCopy.sent.cancelAction }))
    expect(screen.getByText(notificationsCopy.sent.dismissEmailTitle)).toBeInTheDocument()

    await user.click(
      screen.getByRole('button', { name: notificationsCopy.sent.dismissEmailConfirm }),
    )

    await waitFor(() => {
      expect(dismissEmailInvitationActionMock).toHaveBeenCalledWith('ei-direct')
    })
    expect(onSentItemRemoved).toHaveBeenCalledTimes(1)
    expect(screen.getByText(notificationsCopy.sent.emailDismissedToast)).toBeInTheDocument()
  })

  it('reloads when cancel fails with error toast', async () => {
    const user = userEvent.setup()
    cancelSentLinkRequestActionMock.mockResolvedValue(failure(notificationsCopy.toasts.notPending))
    getSentInvitationsActionMock.mockResolvedValue(
      success({ linkRequests: [], emailInvitations: [], nextCursor: null }),
    )

    renderPanel({ linkRequests: sampleSent.linkRequests, emailInvitations: [], nextCursor: null })

    await user.click(screen.getByRole('button', { name: notificationsCopy.sent.cancelAction }))
    await user.click(screen.getByRole('button', { name: notificationsCopy.sent.cancelLinkConfirm }))

    expect(await screen.findByText(notificationsCopy.toasts.notPending)).toBeInTheDocument()
    expect(getSentInvitationsActionMock).toHaveBeenCalled()
  })
})
