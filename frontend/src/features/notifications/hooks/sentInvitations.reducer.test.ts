import { describe, expect, it } from 'vitest'
import {
  createInitialSentInvitationsState,
  sentInvitationsReducer,
} from '@/features/notifications/hooks/sentInvitations.reducer'
import type { SentInvitationsData } from '@/features/notifications/types'

const SAMPLE_SENT: SentInvitationsData = {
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
      createdAt: '2026-12-20T10:00:00.000Z',
    },
  ],
  emailInvitations: [
    {
      id: 'ei-1',
      emailHint: 't•••@correo.com',
      person: { id: 'p-2', nickname: 'Abuela Tere' },
      createdAt: '2026-12-22T10:30:00.000Z',
      canResendAt: null,
      needsEmailToResend: true,
    },
  ],
  nextCursor: 'ei-1',
}

describe('sentInvitationsReducer', () => {
  it('starts loading when initial is undefined and sets error when initial is null', () => {
    expect(createInitialSentInvitationsState(undefined).loading).toBe(true)
    expect(createInitialSentInvitationsState(null).hasError).toBe(true)
    expect(createInitialSentInvitationsState(SAMPLE_SENT).linkRequests).toHaveLength(1)
  })

  it('removes a canceled link request and closes confirmation dialog', () => {
    const initial = createInitialSentInvitationsState(SAMPLE_SENT)
    const opened = sentInvitationsReducer(initial, {
      type: 'open_cancel_link',
      item: SAMPLE_SENT.linkRequests[0]!,
    })
    const canceled = sentInvitationsReducer(opened, {
      type: 'link_canceled',
      linkRequestId: 'lr-1',
    })

    expect(canceled.linkRequests).toEqual([])
    expect(canceled.pendingCancelLink).toBeNull()
    expect(canceled.busyId).toBeNull()
  })

  it('tracks resend validation error and closes modal on rate limit', () => {
    const initial = createInitialSentInvitationsState(SAMPLE_SENT)
    const opened = sentInvitationsReducer(initial, {
      type: 'open_resend_modal',
      item: SAMPLE_SENT.emailInvitations[0]!,
    })
    const withError = sentInvitationsReducer(opened, {
      type: 'resend_validation_error',
      message: 'No coincide con el correo invitado.',
    })
    expect(withError.resendEmailTarget).not.toBeNull()
    expect(withError.resendEmailError).toBe('No coincide con el correo invitado.')

    const limited = sentInvitationsReducer(withError, {
      type: 'resend_limit_reached',
      message: 'Límite alcanzado',
    })
    expect(limited.resendEmailTarget).toBeNull()
    expect(limited.limitError).toBe('Límite alcanzado')
  })

  it('appends paginated email invitations on load_more_success', () => {
    const initial = createInitialSentInvitationsState(SAMPLE_SENT)
    const next = sentInvitationsReducer(initial, {
      type: 'load_more_success',
      data: {
        linkRequests: [],
        emailInvitations: [
          {
            id: 'ei-2',
            emailHint: null,
            person: null,
            createdAt: '2026-12-03T10:00:00.000Z',
            canResendAt: null,
            needsEmailToResend: true,
          },
        ],
        nextCursor: null,
      },
    })

    expect(next.emailInvitations).toHaveLength(2)
    expect(next.nextCursor).toBeNull()
  })
})
