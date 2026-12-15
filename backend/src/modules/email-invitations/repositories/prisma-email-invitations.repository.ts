import type { PrismaClient } from '../../../generated/prisma/client'
import type {
  EmailInvitationsRepository,
  RecordEmailInvitationParams,
} from '../email-invitations.repository'
import type { EmailInvitationCheck } from '../email-invitations.service'

export class PrismaEmailInvitationsRepository implements EmailInvitationsRepository {
  constructor(private readonly prisma: PrismaClient) {}

  async inspect(
    callerUserId: string,
    accountId: string,
    toEmailHash: string,
    since: Date,
  ): Promise<EmailInvitationCheck | null> {
    const [
      sender,
      existingRecipient,
      accountCount24h,
      accountRecipientCount24h,
      globalRecipientCount24h,
    ] = await Promise.all([
      this.prisma.user.findUnique({
        where: { id: callerUserId },
        select: { displayName: true },
      }),
      this.prisma.user.findFirst({
        where: { emailHash: toEmailHash },
        select: { id: true },
      }),
      this.prisma.emailInvitation.count({
        where: { fromAccountId: accountId, createdAt: { gte: since } },
      }),
      this.prisma.emailInvitation.count({
        where: { fromAccountId: accountId, toEmailHash, createdAt: { gte: since } },
      }),
      this.prisma.emailInvitation.count({
        where: { toEmailHash, createdAt: { gte: since } },
      }),
    ])
    if (sender === null) {
      return null
    }
    return {
      senderDisplayName: sender.displayName,
      recipientExists: existingRecipient !== null,
      accountCount24h,
      accountRecipientCount24h,
      globalRecipientCount24h,
    }
  }

  async record(params: RecordEmailInvitationParams): Promise<void> {
    await this.prisma.emailInvitation.create({
      data: {
        fromUserId: params.fromUserId,
        fromAccountId: params.fromAccountId,
        toEmailHash: params.toEmailHash,
      },
    })
  }
}
