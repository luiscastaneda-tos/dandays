import { type EmailHasher, normalizeEmail } from '../../shared/crypto/email-hash'
import type { EmailSender } from '../../shared/email/email-sender'
import { AppError } from '../../shared/errors/app-error'
import type { EmailInvitationsRepository } from './email-invitations.repository'
import { buildInvitationEmail } from './invitation-email'

export const EMAIL_INVITATION_ACCOUNT_DAILY_LIMIT = 20
export const EMAIL_INVITATION_ACCOUNT_RECIPIENT_DAILY_LIMIT = 1
export const EMAIL_INVITATION_GLOBAL_RECIPIENT_DAILY_LIMIT = 2
export const EMAIL_INVITATION_WINDOW_MS = 24 * 60 * 60 * 1000

export interface EmailInvitationCheck {
  readonly senderDisplayName: string
  readonly recipientExists: boolean
  readonly accountCount24h: number
  readonly accountRecipientCount24h: number
  readonly globalRecipientCount24h: number
}

export class EmailInvitationsService {
  constructor(
    private readonly repository: EmailInvitationsRepository,
    private readonly emailHasher: EmailHasher,
    private readonly emailSender: EmailSender,
    private readonly appUrl: string,
    private readonly now: () => Date = () => new Date(),
  ) {}

  async send(
    callerUserId: string,
    accountId: string,
    rawEmail: string,
  ): Promise<{ readonly sent: true }> {
    const email = normalizeEmail(rawEmail)
    const toEmailHash = this.emailHasher.hash(email)
    const since = new Date(this.now().getTime() - EMAIL_INVITATION_WINDOW_MS)
    const check = await this.repository.inspect(callerUserId, accountId, toEmailHash, since)
    if (check === null) {
      throw new AppError('NOT_FOUND', { resource: 'user' })
    }
    if (
      check.accountCount24h >= EMAIL_INVITATION_ACCOUNT_DAILY_LIMIT ||
      check.accountRecipientCount24h >= EMAIL_INVITATION_ACCOUNT_RECIPIENT_DAILY_LIMIT ||
      check.globalRecipientCount24h >= EMAIL_INVITATION_GLOBAL_RECIPIENT_DAILY_LIMIT
    ) {
      throw new AppError('EMAIL_INVITATION_LIMIT_REACHED')
    }
    if (!check.recipientExists) {
      const signupUrl = `${this.appUrl}/crear-cuenta`
      const logoUrl = `${this.appUrl}/assets/dd-full-logo.png`
      const content = buildInvitationEmail(check.senderDisplayName, signupUrl, logoUrl)
      await this.emailSender.send({
        to: email,
        subject: content.subject,
        html: content.html,
        text: content.text,
      })
    }
    await this.repository.record({
      fromUserId: callerUserId,
      fromAccountId: accountId,
      toEmailHash,
    })
    return { sent: true }
  }
}
