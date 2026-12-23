import { type EmailHasher, normalizeEmail } from '../../shared/crypto/email-hash'
import type { EmailSender } from '../../shared/email/email-sender'
import { AppError } from '../../shared/errors/app-error'
import { AVATAR_READ_URL_TTL_SECONDS } from '../../shared/storage/avatar'
import type { FileStorage } from '../../shared/storage/file-storage'
import type { EmailInvitationsRepository } from './email-invitations.repository'
import { buildInvitationEmail } from './invitation-email'

export const EMAIL_INVITATION_ACCOUNT_DAILY_LIMIT = 20
export const EMAIL_INVITATION_ACCOUNT_RECIPIENT_DAILY_LIMIT = 1
export const EMAIL_INVITATION_GLOBAL_RECIPIENT_DAILY_LIMIT = 2
export const EMAIL_INVITATION_WINDOW_MS = 24 * 60 * 60 * 1000
export const SENT_INVITATIONS_PAGE_LIMIT = 20
export const SENT_INVITATIONS_MAX_AGE_MS = 30 * 24 * 60 * 60 * 1000
export const EMAIL_HINT_MAX_LENGTH = 80

export interface EmailInvitationCheck {
  readonly senderDisplayName: string
  readonly recipientExists: boolean
  readonly personExists: boolean
  readonly accountCount24h: number
  readonly accountRecipientCount24h: number
  readonly globalRecipientCount24h: number
}

export interface StoredSentLinkRequest {
  readonly id: string
  readonly person: {
    readonly id: string
    readonly nickname: string | null
  }
  readonly toUser: {
    readonly userId: string
    readonly displayName: string
    readonly username: string
    readonly avatarPath: string | null
  }
  readonly createdAt: Date
}

export interface StoredSentEmailInvitation {
  readonly id: string
  readonly toEmailHint: string | null
  readonly toEmailHash: string
  readonly createdAt: Date
  readonly person: {
    readonly id: string
    readonly nickname: string | null
    readonly email: string | null
  } | null
}

export interface StoredRecentAccountInvitation {
  readonly toEmailHash: string
  readonly createdAt: Date
}

export interface StoredSentData {
  readonly linkRequests: readonly StoredSentLinkRequest[]
  readonly emailInvitations: readonly StoredSentEmailInvitation[]
  readonly recentAccountInvitations: readonly StoredRecentAccountInvitation[]
  readonly nextCursor: string | null
}

export interface ActiveEmailInvitationRecord {
  readonly id: string
  readonly personId: string | null
  readonly toEmailHash: string
  readonly toEmailHint: string | null
  readonly personEmail: string | null
}

export interface SentLinkRequestItem {
  readonly id: string
  readonly person: {
    readonly id: string
    readonly nickname: string | null
  }
  readonly toUser: {
    readonly userId: string
    readonly displayName: string
    readonly username: string
    readonly avatarUrl: string | null
  }
  readonly createdAt: string
}

export interface SentEmailInvitationItem {
  readonly id: string
  readonly emailHint: string | null
  readonly person: {
    readonly id: string
    readonly nickname: string | null
  } | null
  readonly createdAt: string
  readonly canResendAt: string | null
  readonly needsEmailToResend: boolean
}

export interface SentListResult {
  readonly linkRequests: readonly SentLinkRequestItem[]
  readonly emailInvitations: readonly SentEmailInvitationItem[]
  readonly nextCursor: string | null
}

export function maskEmail(normalizedEmail: string): string {
  const atIndex = normalizedEmail.indexOf('@')
  if (atIndex <= 0) {
    return Array.from(normalizedEmail).slice(0, EMAIL_HINT_MAX_LENGTH).join('')
  }
  const local = normalizedEmail.slice(0, atIndex)
  const domain = normalizedEmail.slice(atIndex)
  const firstChar = Array.from(local)[0] ?? ''
  const masked = `${firstChar}•••${domain}`
  return Array.from(masked).slice(0, EMAIL_HINT_MAX_LENGTH).join('')
}

function isRateLimited(check: EmailInvitationCheck): boolean {
  return (
    check.accountCount24h >= EMAIL_INVITATION_ACCOUNT_DAILY_LIMIT ||
    check.accountRecipientCount24h >= EMAIL_INVITATION_ACCOUNT_RECIPIENT_DAILY_LIMIT ||
    check.globalRecipientCount24h >= EMAIL_INVITATION_GLOBAL_RECIPIENT_DAILY_LIMIT
  )
}

function emailMismatchError(): AppError {
  return new AppError('VALIDATION_ERROR', {
    fields: [{ field: 'body.email', message: 'No coincide con el correo invitado.' }],
  })
}

export class EmailInvitationsService {
  constructor(
    private readonly repository: EmailInvitationsRepository,
    private readonly emailHasher: EmailHasher,
    private readonly emailSender: EmailSender,
    private readonly appUrl: string,
    private readonly avatars: FileStorage,
    private readonly now: () => Date = () => new Date(),
  ) {}

  async send(
    callerUserId: string,
    accountId: string,
    rawEmail: string,
    personId?: string,
  ): Promise<{ readonly sent: true }> {
    const email = normalizeEmail(rawEmail)
    const toEmailHash = this.emailHasher.hash(email)
    const since = new Date(this.now().getTime() - EMAIL_INVITATION_WINDOW_MS)
    const check = await this.repository.inspect(
      callerUserId,
      accountId,
      toEmailHash,
      since,
      personId,
    )
    if (check === null) {
      throw new AppError('NOT_FOUND', { resource: 'user' })
    }
    if (personId !== undefined && !check.personExists) {
      throw new AppError('NOT_FOUND', { resource: 'person' })
    }
    if (isRateLimited(check)) {
      throw new AppError('EMAIL_INVITATION_LIMIT_REACHED')
    }
    await this.deliverInvitationIfNeeded(check, email)
    await this.repository.record({
      fromUserId: callerUserId,
      fromAccountId: accountId,
      personId: personId ?? null,
      toEmailHash,
      toEmailHint: maskEmail(email),
    })
    return { sent: true }
  }

  async listSent(accountId: string, cursor?: string): Promise<SentListResult> {
    const now = this.now()
    const thirtyDaysAgo = new Date(now.getTime() - SENT_INVITATIONS_MAX_AGE_MS)
    const twentyFourHoursAgo = new Date(now.getTime() - EMAIL_INVITATION_WINDOW_MS)
    const stored = await this.repository.listSent(accountId, {
      limit: SENT_INVITATIONS_PAGE_LIMIT,
      thirtyDaysAgo,
      twentyFourHoursAgo,
      cursor,
    })

    const avatarPaths = stored.linkRequests
      .map((item) => item.toUser.avatarPath)
      .filter((path): path is string => path !== null)
    const signedUrls =
      avatarPaths.length === 0
        ? new Map<string, string>()
        : await this.avatars.createSignedReadUrls(avatarPaths, AVATAR_READ_URL_TTL_SECONDS)

    const accountBlockingRow =
      stored.recentAccountInvitations.length >= EMAIL_INVITATION_ACCOUNT_DAILY_LIMIT
        ? stored.recentAccountInvitations[EMAIL_INVITATION_ACCOUNT_DAILY_LIMIT - 1]
        : undefined
    const accountUnlockAtMs =
      accountBlockingRow === undefined
        ? null
        : accountBlockingRow.createdAt.getTime() + EMAIL_INVITATION_WINDOW_MS

    const recentByHash = new Map<string, number[]>()
    for (const row of stored.recentAccountInvitations) {
      const list = recentByHash.get(row.toEmailHash)
      const time = row.createdAt.getTime()
      if (list === undefined) {
        recentByHash.set(row.toEmailHash, [time])
      } else {
        list.push(time)
      }
    }

    return {
      linkRequests: stored.linkRequests.map((item) => ({
        id: item.id,
        person: item.person,
        toUser: {
          userId: item.toUser.userId,
          displayName: item.toUser.displayName,
          username: item.toUser.username,
          avatarUrl:
            item.toUser.avatarPath === null
              ? null
              : (signedUrls.get(item.toUser.avatarPath) ?? null),
        },
        createdAt: item.createdAt.toISOString(),
      })),
      emailInvitations: stored.emailInvitations.map((item) => {
        const recipientTimes = recentByHash.get(item.toEmailHash) ?? []
        const recipientBlockingTime =
          recipientTimes.length >= EMAIL_INVITATION_ACCOUNT_RECIPIENT_DAILY_LIMIT
            ? recipientTimes[EMAIL_INVITATION_ACCOUNT_RECIPIENT_DAILY_LIMIT - 1]
            : undefined
        const recipientUnlockAtMs =
          recipientBlockingTime === undefined
            ? null
            : recipientBlockingTime + EMAIL_INVITATION_WINDOW_MS
        const canResendAt =
          accountUnlockAtMs === null && recipientUnlockAtMs === null
            ? null
            : new Date(Math.max(accountUnlockAtMs ?? 0, recipientUnlockAtMs ?? 0)).toISOString()

        const personEmail = item.person?.email ?? null
        const personMatchesHash =
          personEmail !== null &&
          personEmail.trim() !== '' &&
          this.emailHasher.hash(personEmail) === item.toEmailHash

        return {
          id: item.id,
          emailHint: item.toEmailHint,
          person:
            item.person === null ? null : { id: item.person.id, nickname: item.person.nickname },
          createdAt: item.createdAt.toISOString(),
          canResendAt,
          needsEmailToResend: !personMatchesHash,
        }
      }),
      nextCursor: stored.nextCursor,
    }
  }

  async resend(
    callerUserId: string,
    accountId: string,
    invitationId: string,
    rawEmail?: string,
  ): Promise<{ readonly sent: true }> {
    const existing = await this.repository.findActiveById(accountId, invitationId)
    if (existing === null) {
      throw new AppError('NOT_FOUND', { resource: 'email invitation' })
    }
    const targetEmail = this.resolveResendEmail(existing, rawEmail)
    const now = this.now()
    const since = new Date(now.getTime() - EMAIL_INVITATION_WINDOW_MS)
    const check = await this.repository.inspect(
      callerUserId,
      accountId,
      existing.toEmailHash,
      since,
    )
    if (check === null) {
      throw new AppError('NOT_FOUND', { resource: 'user' })
    }
    if (isRateLimited(check)) {
      throw new AppError('EMAIL_INVITATION_LIMIT_REACHED')
    }
    await this.deliverInvitationIfNeeded(check, targetEmail)
    await this.repository.resend({
      existingId: existing.id,
      fromUserId: callerUserId,
      fromAccountId: accountId,
      personId: existing.personId,
      toEmailHash: existing.toEmailHash,
      toEmailHint: existing.toEmailHint ?? maskEmail(targetEmail),
      dismissedAt: now,
    })
    return { sent: true }
  }

  async dismiss(accountId: string, invitationId: string): Promise<void> {
    const dismissed = await this.repository.dismiss(accountId, invitationId, this.now())
    if (!dismissed) {
      throw new AppError('NOT_FOUND', { resource: 'email invitation' })
    }
  }

  private resolveResendEmail(existing: ActiveEmailInvitationRecord, rawEmail?: string): string {
    const candidate =
      rawEmail ??
      (existing.personEmail !== null && existing.personEmail.trim() !== ''
        ? existing.personEmail
        : null)
    if (candidate === null) {
      throw emailMismatchError()
    }
    const normalized = normalizeEmail(candidate)
    if (this.emailHasher.hash(normalized) !== existing.toEmailHash) {
      throw emailMismatchError()
    }
    return normalized
  }

  private async deliverInvitationIfNeeded(
    check: EmailInvitationCheck,
    normalizedEmail: string,
  ): Promise<void> {
    if (check.recipientExists) {
      return
    }
    const signupUrl = `${this.appUrl}/crear-cuenta`
    const logoUrl = `${this.appUrl}/assets/dd-full-logo.png`
    const content = buildInvitationEmail(check.senderDisplayName, signupUrl, logoUrl)
    await this.emailSender.send({
      to: normalizedEmail,
      subject: content.subject,
      html: content.html,
      text: content.text,
    })
  }
}
