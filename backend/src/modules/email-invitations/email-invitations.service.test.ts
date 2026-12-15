import { describe, expect, it, vi } from 'vitest'
import { createEmailHasher } from '../../shared/crypto/email-hash'
import type { EmailMessage, EmailSender } from '../../shared/email/email-sender'
import type { EmailInvitationsRepository } from './email-invitations.repository'
import {
  EMAIL_INVITATION_ACCOUNT_DAILY_LIMIT,
  EMAIL_INVITATION_ACCOUNT_RECIPIENT_DAILY_LIMIT,
  EMAIL_INVITATION_GLOBAL_RECIPIENT_DAILY_LIMIT,
  EmailInvitationsService,
} from './email-invitations.service'

const CALLER_ID = '11111111-1111-4111-8111-111111111111'
const ACCOUNT_ID = '22222222-2222-4222-8222-222222222222'
const SECRET = 'test-email-hash-secret-with-at-least-thirty-two-chars'

describe('EmailInvitationsService', () => {
  it('sends an invitation email and records the hash when recipient has no account', async () => {
    const sentMessages: EmailMessage[] = []
    const sender: EmailSender = {
      send: (message) => {
        sentMessages.push(message)
        return Promise.resolve()
      },
    }
    const inspect = vi.fn().mockResolvedValue({
      senderDisplayName: 'Ana Ruiz',
      recipientExists: false,
      accountCount24h: 0,
      accountRecipientCount24h: 0,
      globalRecipientCount24h: 0,
    })
    const record = vi.fn().mockResolvedValue(undefined)
    const repo: EmailInvitationsRepository = { inspect, record }
    const hasher = createEmailHasher(SECRET)
    const service = new EmailInvitationsService(repo, hasher, sender, 'http://localhost:3000')

    const result = await service.send(CALLER_ID, ACCOUNT_ID, '  LUPITA@CORREO.COM ')

    expect(result).toEqual({ sent: true })
    expect(sentMessages).toHaveLength(1)
    expect(sentMessages[0]?.to).toBe('lupita@correo.com')
    expect(sentMessages[0]?.subject).toBe('Ana Ruiz te invita a Dandays')
    expect(sentMessages[0]?.html).toContain('http://localhost:3000/crear-cuenta')
    expect(record).toHaveBeenCalledWith({
      fromUserId: CALLER_ID,
      fromAccountId: ACCOUNT_ID,
      toEmailHash: hasher.hash('lupita@correo.com'),
    })
  })

  it('returns neutral sent=true without sending an email when the account already exists', async () => {
    const sendMock = vi.fn().mockResolvedValue(undefined)
    const inspect = vi.fn().mockResolvedValue({
      senderDisplayName: 'Ana Ruiz',
      recipientExists: true,
      accountCount24h: 0,
      accountRecipientCount24h: 0,
      globalRecipientCount24h: 0,
    })
    const record = vi.fn().mockResolvedValue(undefined)
    const service = new EmailInvitationsService(
      { inspect, record },
      createEmailHasher(SECRET),
      { send: sendMock },
      'http://localhost:3000',
    )

    const result = await service.send(CALLER_ID, ACCOUNT_ID, 'ana@correo.com')

    expect(result).toEqual({ sent: true })
    expect(sendMock).not.toHaveBeenCalled()
    expect(record).toHaveBeenCalledTimes(1)
  })

  it.each([
    ['account daily limit', { accountCount24h: EMAIL_INVITATION_ACCOUNT_DAILY_LIMIT }],
    [
      'account-to-recipient daily limit',
      { accountRecipientCount24h: EMAIL_INVITATION_ACCOUNT_RECIPIENT_DAILY_LIMIT },
    ],
    [
      'global recipient daily limit',
      { globalRecipientCount24h: EMAIL_INVITATION_GLOBAL_RECIPIENT_DAILY_LIMIT },
    ],
  ])('rejects with EMAIL_INVITATION_LIMIT_REACHED on %s', async (_label, overrides) => {
    const sendMock = vi.fn()
    const record = vi.fn()
    const inspect = vi.fn().mockResolvedValue({
      senderDisplayName: 'Ana Ruiz',
      recipientExists: false,
      accountCount24h: 0,
      accountRecipientCount24h: 0,
      globalRecipientCount24h: 0,
      ...overrides,
    })
    const service = new EmailInvitationsService(
      { inspect, record },
      createEmailHasher(SECRET),
      { send: sendMock },
      'http://localhost:3000',
    )

    await expect(service.send(CALLER_ID, ACCOUNT_ID, 'ana@correo.com')).rejects.toMatchObject({
      code: 'EMAIL_INVITATION_LIMIT_REACHED',
      status: 429,
    })
    expect(sendMock).not.toHaveBeenCalled()
    expect(record).not.toHaveBeenCalled()
  })
})
