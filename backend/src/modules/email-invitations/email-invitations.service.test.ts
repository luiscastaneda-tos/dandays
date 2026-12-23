import { describe, expect, it, vi } from 'vitest'
import { createEmailHasher } from '../../shared/crypto/email-hash'
import type { EmailMessage, EmailSender } from '../../shared/email/email-sender'
import type { FileStorage, SignedUpload } from '../../shared/storage/file-storage'
import type { EmailInvitationsRepository } from './email-invitations.repository'
import {
  resendEmailInvitationBodySchema,
  sendEmailInvitationBodySchema,
} from './email-invitations.schemas'
import {
  EMAIL_HINT_MAX_LENGTH,
  EMAIL_INVITATION_ACCOUNT_DAILY_LIMIT,
  EMAIL_INVITATION_ACCOUNT_RECIPIENT_DAILY_LIMIT,
  EMAIL_INVITATION_GLOBAL_RECIPIENT_DAILY_LIMIT,
  EMAIL_INVITATION_WINDOW_MS,
  EmailInvitationsService,
  maskEmail,
  SENT_INVITATIONS_MAX_AGE_MS,
  SENT_INVITATIONS_PAGE_LIMIT,
} from './email-invitations.service'

const CALLER_ID = '11111111-1111-4111-8111-111111111111'
const ACCOUNT_ID = '22222222-2222-4222-8222-222222222222'
const PERSON_ID = '33333333-3333-4333-8333-333333333333'
const INVITATION_ID = '44444444-4444-4444-8444-444444444444'
const LINK_REQUEST_ID = '55555555-5555-4555-8555-555555555555'
const TARGET_USER_ID = '66666666-6666-4666-8666-666666666666'
const SECRET = 'test-email-hash-secret-with-at-least-thirty-two-chars'

function createFakeStorage(): FileStorage {
  return {
    createSignedUploadUrl: (path: string): Promise<SignedUpload> =>
      Promise.resolve({ path, uploadUrl: `https://storage.test/${path}`, token: 't' }),
    createSignedReadUrl: (path: string): Promise<string | null> =>
      Promise.resolve(`https://storage.test/${path}`),
    createSignedReadUrls: (paths: readonly string[]): Promise<ReadonlyMap<string, string>> =>
      Promise.resolve(new Map(paths.map((p) => [p, `https://storage.test/${p}`]))),
    stat: (): Promise<null> => Promise.resolve(null),
    delete: (): Promise<void> => Promise.resolve(),
  }
}

function createRepoMock(): {
  [K in keyof EmailInvitationsRepository]: ReturnType<typeof vi.fn<EmailInvitationsRepository[K]>>
} {
  return {
    inspect: vi.fn(),
    record: vi.fn(),
    listSent: vi.fn(),
    findActiveById: vi.fn(),
    resend: vi.fn(),
    dismiss: vi.fn(),
  }
}

describe('EmailInvitationsService', () => {
  it('masks emails with first char, three bullets and domain capped at 80 chars', () => {
    expect(maskEmail('tere@correo.com')).toBe('t•••@correo.com')
    const longDomain = `${'a'.repeat(90)}.com`
    const masked = maskEmail(`z@${longDomain}`)
    expect(masked.length).toBe(EMAIL_HINT_MAX_LENGTH)
    expect(masked.startsWith('z•••@')).toBe(true)
  })

  it('sends an invitation email and records hash, personId and masked hint when recipient has no account', async () => {
    const sentMessages: EmailMessage[] = []
    const sender: EmailSender = {
      send: (message) => {
        sentMessages.push(message)
        return Promise.resolve()
      },
    }
    const repo = createRepoMock()
    repo.inspect.mockResolvedValue({
      senderDisplayName: 'Ana Ruiz',
      recipientExists: false,
      personExists: true,
      accountCount24h: 0,
      accountRecipientCount24h: 0,
      globalRecipientCount24h: 0,
    })
    repo.record.mockResolvedValue(undefined)
    const hasher = createEmailHasher(SECRET)
    const service = new EmailInvitationsService(
      repo,
      hasher,
      sender,
      'http://localhost:3000',
      createFakeStorage(),
    )

    const result = await service.send(CALLER_ID, ACCOUNT_ID, '  LUPITA@CORREO.COM ', PERSON_ID)

    expect(result).toEqual({ sent: true })
    expect(sentMessages).toHaveLength(1)
    expect(sentMessages[0]?.to).toBe('lupita@correo.com')
    expect(sentMessages[0]?.subject).toBe('Ana Ruiz te invita a Dandays')
    expect(sentMessages[0]?.html).toContain('http://localhost:3000/crear-cuenta')
    expect(repo.record).toHaveBeenCalledWith({
      fromUserId: CALLER_ID,
      fromAccountId: ACCOUNT_ID,
      personId: PERSON_ID,
      toEmailHash: hasher.hash('lupita@correo.com'),
      toEmailHint: 'l•••@correo.com',
    })
  })

  it('rejects send with NOT_FOUND when personId does not belong to the account', async () => {
    const sendMock = vi.fn()
    const repo = createRepoMock()
    repo.inspect.mockResolvedValue({
      senderDisplayName: 'Ana Ruiz',
      recipientExists: false,
      personExists: false,
      accountCount24h: 0,
      accountRecipientCount24h: 0,
      globalRecipientCount24h: 0,
    })
    const service = new EmailInvitationsService(
      repo,
      createEmailHasher(SECRET),
      { send: sendMock },
      'http://localhost:3000',
      createFakeStorage(),
    )

    await expect(
      service.send(CALLER_ID, ACCOUNT_ID, 'lupita@correo.com', PERSON_ID),
    ).rejects.toMatchObject({
      code: 'NOT_FOUND',
      status: 404,
    })
    expect(sendMock).not.toHaveBeenCalled()
    expect(repo.record).not.toHaveBeenCalled()
  })

  it('returns neutral sent=true without sending an email when the account already exists', async () => {
    const sendMock = vi.fn().mockResolvedValue(undefined)
    const repo = createRepoMock()
    repo.inspect.mockResolvedValue({
      senderDisplayName: 'Ana Ruiz',
      recipientExists: true,
      personExists: false,
      accountCount24h: 0,
      accountRecipientCount24h: 0,
      globalRecipientCount24h: 0,
    })
    repo.record.mockResolvedValue(undefined)
    const service = new EmailInvitationsService(
      repo,
      createEmailHasher(SECRET),
      { send: sendMock },
      'http://localhost:3000',
      createFakeStorage(),
    )

    const result = await service.send(CALLER_ID, ACCOUNT_ID, 'ana@correo.com')

    expect(result).toEqual({ sent: true })
    expect(sendMock).not.toHaveBeenCalled()
    expect(repo.record).toHaveBeenCalledWith({
      fromUserId: CALLER_ID,
      fromAccountId: ACCOUNT_ID,
      personId: null,
      toEmailHash: createEmailHasher(SECRET).hash('ana@correo.com'),
      toEmailHint: 'a•••@correo.com',
    })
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
    const repo = createRepoMock()
    repo.inspect.mockResolvedValue({
      senderDisplayName: 'Ana Ruiz',
      recipientExists: false,
      personExists: false,
      accountCount24h: 0,
      accountRecipientCount24h: 0,
      globalRecipientCount24h: 0,
      ...overrides,
    })
    const service = new EmailInvitationsService(
      repo,
      createEmailHasher(SECRET),
      { send: sendMock },
      'http://localhost:3000',
      createFakeStorage(),
    )

    await expect(service.send(CALLER_ID, ACCOUNT_ID, 'ana@correo.com')).rejects.toMatchObject({
      code: 'EMAIL_INVITATION_LIMIT_REACHED',
      status: 429,
    })
    expect(sendMock).not.toHaveBeenCalled()
    expect(repo.record).not.toHaveBeenCalled()
  })

  it('lists sent link requests with signed avatars and computes canResendAt and needsEmailToResend', async () => {
    const now = new Date('2026-12-22T12:00:00.000Z')
    const hasher = createEmailHasher(SECRET)
    const tereHash = hasher.hash('tere@correo.com')
    const olderHash = hasher.hash('older@correo.com')
    const mismatchHash = hasher.hash('old-email@correo.com')
    const recentSentAt = new Date('2026-12-22T10:30:00.000Z')
    const olderSentAt = new Date('2026-12-10T08:00:00.000Z')
    const repo = createRepoMock()
    repo.listSent.mockResolvedValue({
      linkRequests: [
        {
          id: LINK_REQUEST_ID,
          person: { id: PERSON_ID, nickname: 'Lupita' },
          toUser: {
            userId: TARGET_USER_ID,
            displayName: 'Lupita Ruiz',
            username: 'lupitar',
            avatarPath: 'users/u1/avatar.jpg',
          },
          createdAt: new Date('2026-12-20T10:00:00.000Z'),
        },
        {
          id: '77777777-7777-4777-8777-777777777777',
          person: { id: '88888888-8888-4888-8888-888888888888', nickname: null },
          toUser: {
            userId: '99999999-9999-4999-8999-999999999999',
            displayName: 'Carlos',
            username: 'carlos',
            avatarPath: null,
          },
          createdAt: new Date('2026-12-19T10:00:00.000Z'),
        },
      ],
      emailInvitations: [
        {
          id: INVITATION_ID,
          toEmailHint: 't•••@correo.com',
          toEmailHash: tereHash,
          createdAt: recentSentAt,
          person: { id: PERSON_ID, nickname: 'Abuela Tere', email: 'Tere@Correo.com' },
        },
        {
          id: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
          toEmailHint: 'o•••@correo.com',
          toEmailHash: olderHash,
          createdAt: olderSentAt,
          person: null,
        },
        {
          id: 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',
          toEmailHint: null,
          toEmailHash: mismatchHash,
          createdAt: olderSentAt,
          person: {
            id: 'cccccccc-cccc-4ccc-8ccc-cccccccccccc',
            nickname: 'Tío',
            email: 'new@correo.com',
          },
        },
      ],
      recentAccountInvitations: [{ toEmailHash: tereHash, createdAt: recentSentAt }],
      nextCursor: 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',
    })
    const service = new EmailInvitationsService(
      repo,
      hasher,
      { send: vi.fn() },
      'http://localhost:3000',
      createFakeStorage(),
      () => now,
    )

    const result = await service.listSent(ACCOUNT_ID, 'dddddddd-dddd-4ddd-8ddd-dddddddddddd')

    expect(repo.listSent).toHaveBeenCalledWith(ACCOUNT_ID, {
      limit: SENT_INVITATIONS_PAGE_LIMIT,
      thirtyDaysAgo: new Date(now.getTime() - SENT_INVITATIONS_MAX_AGE_MS),
      twentyFourHoursAgo: new Date(now.getTime() - EMAIL_INVITATION_WINDOW_MS),
      cursor: 'dddddddd-dddd-4ddd-8ddd-dddddddddddd',
    })
    expect(result).toEqual({
      linkRequests: [
        {
          id: LINK_REQUEST_ID,
          person: { id: PERSON_ID, nickname: 'Lupita' },
          toUser: {
            userId: TARGET_USER_ID,
            displayName: 'Lupita Ruiz',
            username: 'lupitar',
            avatarUrl: 'https://storage.test/users/u1/avatar.jpg',
          },
          createdAt: '2026-12-20T10:00:00.000Z',
        },
        {
          id: '77777777-7777-4777-8777-777777777777',
          person: { id: '88888888-8888-4888-8888-888888888888', nickname: null },
          toUser: {
            userId: '99999999-9999-4999-8999-999999999999',
            displayName: 'Carlos',
            username: 'carlos',
            avatarUrl: null,
          },
          createdAt: '2026-12-19T10:00:00.000Z',
        },
      ],
      emailInvitations: [
        {
          id: INVITATION_ID,
          emailHint: 't•••@correo.com',
          person: { id: PERSON_ID, nickname: 'Abuela Tere' },
          createdAt: '2026-12-22T10:30:00.000Z',
          canResendAt: '2026-12-23T10:30:00.000Z',
          needsEmailToResend: false,
        },
        {
          id: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
          emailHint: 'o•••@correo.com',
          person: null,
          createdAt: '2026-12-10T08:00:00.000Z',
          canResendAt: null,
          needsEmailToResend: true,
        },
        {
          id: 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',
          emailHint: null,
          person: { id: 'cccccccc-cccc-4ccc-8ccc-cccccccccccc', nickname: 'Tío' },
          createdAt: '2026-12-10T08:00:00.000Z',
          canResendAt: null,
          needsEmailToResend: true,
        },
      ],
      nextCursor: 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',
    })
  })

  it('computes canResendAt from the 20-per-24h account limit when account quota is full', async () => {
    const now = new Date('2026-12-22T12:00:00.000Z')
    const hasher = createEmailHasher(SECRET)
    const oldTargetHash = hasher.hash('old@correo.com')
    const recentRows = Array.from({ length: EMAIL_INVITATION_ACCOUNT_DAILY_LIMIT }, (_, index) => ({
      toEmailHash: hasher.hash(`user${String(index)}@correo.com`),
      createdAt: new Date(now.getTime() - (index + 1) * 60 * 60 * 1000),
    }))
    const oldestBlockingTime = recentRows[EMAIL_INVITATION_ACCOUNT_DAILY_LIMIT - 1]?.createdAt
    const repo = createRepoMock()
    repo.listSent.mockResolvedValue({
      linkRequests: [],
      emailInvitations: [
        {
          id: INVITATION_ID,
          toEmailHint: 'o•••@correo.com',
          toEmailHash: oldTargetHash,
          createdAt: new Date('2026-12-10T08:00:00.000Z'),
          person: null,
        },
      ],
      recentAccountInvitations: recentRows,
      nextCursor: null,
    })
    const service = new EmailInvitationsService(
      repo,
      hasher,
      { send: vi.fn() },
      'http://localhost:3000',
      createFakeStorage(),
      () => now,
    )

    const result = await service.listSent(ACCOUNT_ID)

    expect(result.emailInvitations[0]?.canResendAt).toBe(
      new Date((oldestBlockingTime?.getTime() ?? 0) + EMAIL_INVITATION_WINDOW_MS).toISOString(),
    )
  })

  it('resends an invitation using person.email when body.email is omitted and dismisses the old row', async () => {
    const now = new Date('2026-12-24T12:00:00.000Z')
    const hasher = createEmailHasher(SECRET)
    const targetHash = hasher.hash('tere@correo.com')
    const sentMessages: EmailMessage[] = []
    const repo = createRepoMock()
    repo.findActiveById.mockResolvedValue({
      id: INVITATION_ID,
      personId: PERSON_ID,
      toEmailHash: targetHash,
      toEmailHint: 't•••@correo.com',
      personEmail: 'Tere@Correo.com',
    })
    repo.inspect.mockResolvedValue({
      senderDisplayName: 'Ana Ruiz',
      recipientExists: false,
      personExists: true,
      accountCount24h: 0,
      accountRecipientCount24h: 0,
      globalRecipientCount24h: 0,
    })
    repo.resend.mockResolvedValue(undefined)
    const service = new EmailInvitationsService(
      repo,
      hasher,
      {
        send: (message) => {
          sentMessages.push(message)
          return Promise.resolve()
        },
      },
      'http://localhost:3000',
      createFakeStorage(),
      () => now,
    )

    const result = await service.resend(CALLER_ID, ACCOUNT_ID, INVITATION_ID)

    expect(result).toEqual({ sent: true })
    expect(sentMessages).toHaveLength(1)
    expect(sentMessages[0]?.to).toBe('tere@correo.com')
    expect(repo.resend).toHaveBeenCalledWith({
      existingId: INVITATION_ID,
      fromUserId: CALLER_ID,
      fromAccountId: ACCOUNT_ID,
      personId: PERSON_ID,
      toEmailHash: targetHash,
      toEmailHint: 't•••@correo.com',
      dismissedAt: now,
    })
  })

  it('resends an invitation with explicit body.email and populates hint if missing', async () => {
    const now = new Date('2026-12-24T12:00:00.000Z')
    const hasher = createEmailHasher(SECRET)
    const targetHash = hasher.hash('abuela@correo.com')
    const sendMock = vi.fn().mockResolvedValue(undefined)
    const repo = createRepoMock()
    repo.findActiveById.mockResolvedValue({
      id: INVITATION_ID,
      personId: null,
      toEmailHash: targetHash,
      toEmailHint: null,
      personEmail: null,
    })
    repo.inspect.mockResolvedValue({
      senderDisplayName: 'Ana Ruiz',
      recipientExists: true,
      personExists: false,
      accountCount24h: 0,
      accountRecipientCount24h: 0,
      globalRecipientCount24h: 0,
    })
    repo.resend.mockResolvedValue(undefined)
    const service = new EmailInvitationsService(
      repo,
      hasher,
      { send: sendMock },
      'http://localhost:3000',
      createFakeStorage(),
      () => now,
    )

    const result = await service.resend(CALLER_ID, ACCOUNT_ID, INVITATION_ID, 'ABUELA@CORREO.COM')

    expect(result).toEqual({ sent: true })
    expect(sendMock).not.toHaveBeenCalled()
    expect(repo.resend).toHaveBeenCalledWith({
      existingId: INVITATION_ID,
      fromUserId: CALLER_ID,
      fromAccountId: ACCOUNT_ID,
      personId: null,
      toEmailHash: targetHash,
      toEmailHint: 'a•••@correo.com',
      dismissedAt: now,
    })
  })

  it('rejects resend with VALIDATION_ERROR when email is missing or does not match hash', async () => {
    const hasher = createEmailHasher(SECRET)
    const repo = createRepoMock()
    repo.findActiveById.mockResolvedValue({
      id: INVITATION_ID,
      personId: PERSON_ID,
      toEmailHash: hasher.hash('tere@correo.com'),
      toEmailHint: 't•••@correo.com',
      personEmail: 'otra@correo.com',
    })
    const service = new EmailInvitationsService(
      repo,
      hasher,
      { send: vi.fn() },
      'http://localhost:3000',
      createFakeStorage(),
    )

    await expect(service.resend(CALLER_ID, ACCOUNT_ID, INVITATION_ID)).rejects.toMatchObject({
      code: 'VALIDATION_ERROR',
      status: 400,
      details: {
        fields: [{ field: 'body.email', message: 'No coincide con el correo invitado.' }],
      },
    })
    await expect(
      service.resend(CALLER_ID, ACCOUNT_ID, INVITATION_ID, 'wrong@correo.com'),
    ).rejects.toMatchObject({
      code: 'VALIDATION_ERROR',
      status: 400,
    })
    expect(repo.inspect).not.toHaveBeenCalled()
    expect(repo.resend).not.toHaveBeenCalled()
  })

  it('rejects resend with NOT_FOUND when invitation does not exist or is dismissed', async () => {
    const repo = createRepoMock()
    repo.findActiveById.mockResolvedValue(null)
    const service = new EmailInvitationsService(
      repo,
      createEmailHasher(SECRET),
      { send: vi.fn() },
      'http://localhost:3000',
      createFakeStorage(),
    )

    await expect(service.resend(CALLER_ID, ACCOUNT_ID, INVITATION_ID)).rejects.toMatchObject({
      code: 'NOT_FOUND',
      status: 404,
    })
  })

  it('rejects resend with EMAIL_INVITATION_LIMIT_REACHED when rate limited', async () => {
    const hasher = createEmailHasher(SECRET)
    const repo = createRepoMock()
    repo.findActiveById.mockResolvedValue({
      id: INVITATION_ID,
      personId: PERSON_ID,
      toEmailHash: hasher.hash('tere@correo.com'),
      toEmailHint: 't•••@correo.com',
      personEmail: 'tere@correo.com',
    })
    repo.inspect.mockResolvedValue({
      senderDisplayName: 'Ana Ruiz',
      recipientExists: false,
      personExists: true,
      accountCount24h: 1,
      accountRecipientCount24h: 1,
      globalRecipientCount24h: 1,
    })
    const service = new EmailInvitationsService(
      repo,
      hasher,
      { send: vi.fn() },
      'http://localhost:3000',
      createFakeStorage(),
    )

    await expect(service.resend(CALLER_ID, ACCOUNT_ID, INVITATION_ID)).rejects.toMatchObject({
      code: 'EMAIL_INVITATION_LIMIT_REACHED',
      status: 429,
    })
    expect(repo.resend).not.toHaveBeenCalled()
  })

  it('dismisses an owned invitation idempotently and throws NOT_FOUND otherwise', async () => {
    const now = new Date('2026-12-24T12:00:00.000Z')
    const repo = createRepoMock()
    repo.dismiss.mockResolvedValueOnce(true).mockResolvedValueOnce(false)
    const service = new EmailInvitationsService(
      repo,
      createEmailHasher(SECRET),
      { send: vi.fn() },
      'http://localhost:3000',
      createFakeStorage(),
      () => now,
    )

    await expect(service.dismiss(ACCOUNT_ID, INVITATION_ID)).resolves.toBeUndefined()
    expect(repo.dismiss).toHaveBeenCalledWith(ACCOUNT_ID, INVITATION_ID, now)

    await expect(service.dismiss(ACCOUNT_ID, INVITATION_ID)).rejects.toMatchObject({
      code: 'NOT_FOUND',
      status: 404,
    })
  })

  it('validates optional personId and optional resend body schemas', () => {
    expect(sendEmailInvitationBodySchema.parse({ email: 'ana@correo.com' })).toEqual({
      email: 'ana@correo.com',
    })
    expect(
      sendEmailInvitationBodySchema.parse({ email: 'ana@correo.com', personId: PERSON_ID }),
    ).toEqual({
      email: 'ana@correo.com',
      personId: PERSON_ID,
    })
    expect(resendEmailInvitationBodySchema.parse(undefined)).toEqual({})
    expect(resendEmailInvitationBodySchema.parse({})).toEqual({})
    expect(resendEmailInvitationBodySchema.parse({ email: 'ana@correo.com' })).toEqual({
      email: 'ana@correo.com',
    })
  })
})
