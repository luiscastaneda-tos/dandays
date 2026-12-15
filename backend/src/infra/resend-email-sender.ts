import type { EmailMessage, EmailSender } from '../shared/email/email-sender'
import { AppError } from '../shared/errors/app-error'
import { logger } from '../shared/logger/logger'

const RESEND_EMAILS_URL = 'https://api.resend.com/emails'

export type FetchLike = (input: string, init: RequestInit) => Promise<Response>

export class ResendEmailSender implements EmailSender {
  constructor(
    private readonly apiKey: string,
    private readonly from: string,
    private readonly fetchFn: FetchLike = (input, init) => fetch(input, init),
  ) {}

  async send(message: EmailMessage): Promise<void> {
    let response: Response
    try {
      response = await this.fetchFn(RESEND_EMAILS_URL, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${this.apiKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          from: this.from,
          to: [message.to],
          subject: message.subject,
          html: message.html,
          text: message.text,
        }),
      })
    } catch (error: unknown) {
      logger.error('Failed to connect to Resend API.', {
        error: error instanceof Error ? error.message : String(error),
      })
      throw new AppError('EMAIL_DELIVERY_FAILED')
    }
    if (!response.ok) {
      const responseText = await response.text().catch(() => '')
      logger.error('Resend API rejected email send.', {
        status: response.status,
        body: responseText,
        from: this.from,
      })
      throw new AppError('EMAIL_DELIVERY_FAILED')
    }
  }
}
