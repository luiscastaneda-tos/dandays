import type { PrismaClient } from '../../../generated/prisma/client'
import type {
  EmailInvitationsRepository,
  ListSentParams,
  RecordEmailInvitationParams,
  ResendEmailInvitationParams,
} from '../email-invitations.repository'
import type {
  ActiveEmailInvitationRecord,
  EmailInvitationCheck,
  StoredSentData,
} from '../email-invitations.service'

export class PrismaEmailInvitationsRepository implements EmailInvitationsRepository {
  constructor(private readonly prisma: PrismaClient) {}

  async inspect(
    callerUserId: string,
    accountId: string,
    toEmailHash: string,
    since: Date,
    personId?: string,
  ): Promise<EmailInvitationCheck | null> {
    const [
      sender,
      existingRecipient,
      person,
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
      personId === undefined
        ? Promise.resolve(null)
        : this.prisma.person.findFirst({
            where: { id: personId, accountId },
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
      personExists: person !== null,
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
        personId: params.personId,
        toEmailHash: params.toEmailHash,
        toEmailHint: params.toEmailHint,
      },
    })
  }

  async listSent(accountId: string, params: ListSentParams): Promise<StoredSentData> {
    const [linkRequests, invitationRows, recentAccountInvitations] = await Promise.all([
      this.prisma.personLinkRequest.findMany({
        where: { fromAccountId: accountId, status: 'pending' },
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
        select: {
          id: true,
          createdAt: true,
          person: { select: { id: true, fullName: true, nickname: true } },
          toUser: { select: { id: true, displayName: true, username: true, avatarPath: true } },
        },
      }),
      this.prisma.emailInvitation.findMany({
        where: {
          fromAccountId: accountId,
          dismissedAt: null,
          createdAt: { gte: params.thirtyDaysAgo },
          OR: [{ personId: null }, { person: { is: { linkedUserId: null } } }],
        },
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
        ...(params.cursor === undefined ? {} : { cursor: { id: params.cursor }, skip: 1 }),
        take: params.limit + 1,
        select: {
          id: true,
          toEmailHint: true,
          toEmailHash: true,
          createdAt: true,
          person: { select: { id: true, fullName: true, nickname: true, email: true } },
        },
      }),
      this.prisma.emailInvitation.findMany({
        where: {
          fromAccountId: accountId,
          createdAt: { gte: params.twentyFourHoursAgo },
        },
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
        select: { toEmailHash: true, createdAt: true },
      }),
    ])

    const hasMore = invitationRows.length > params.limit
    const pageRows = hasMore ? invitationRows.slice(0, params.limit) : invitationRows
    const nextCursor = hasMore ? (pageRows.at(-1)?.id ?? null) : null

    return {
      linkRequests: linkRequests.map((item) => ({
        id: item.id,
        person: {
          id: item.person.id,
          nickname: item.person.nickname ?? item.person.fullName,
        },
        toUser: {
          userId: item.toUser.id,
          displayName: item.toUser.displayName,
          username: item.toUser.username,
          avatarPath: item.toUser.avatarPath,
        },
        createdAt: item.createdAt,
      })),
      emailInvitations: pageRows.map((item) => ({
        id: item.id,
        toEmailHint: item.toEmailHint,
        toEmailHash: item.toEmailHash,
        createdAt: item.createdAt,
        person:
          item.person === null
            ? null
            : {
                id: item.person.id,
                nickname: item.person.nickname ?? item.person.fullName,
                email: item.person.email,
              },
      })),
      recentAccountInvitations,
      nextCursor,
    }
  }

  async findActiveById(
    accountId: string,
    invitationId: string,
  ): Promise<ActiveEmailInvitationRecord | null> {
    const row = await this.prisma.emailInvitation.findFirst({
      where: {
        id: invitationId,
        fromAccountId: accountId,
        dismissedAt: null,
      },
      select: {
        id: true,
        personId: true,
        toEmailHash: true,
        toEmailHint: true,
        person: { select: { email: true } },
      },
    })
    if (row === null) {
      return null
    }
    return {
      id: row.id,
      personId: row.personId,
      toEmailHash: row.toEmailHash,
      toEmailHint: row.toEmailHint,
      personEmail: row.person?.email ?? null,
    }
  }

  async resend(params: ResendEmailInvitationParams): Promise<void> {
    await this.prisma.$transaction(async (tx) => {
      await tx.emailInvitation.updateMany({
        where: {
          id: params.existingId,
          fromAccountId: params.fromAccountId,
          dismissedAt: null,
        },
        data: { dismissedAt: params.dismissedAt },
      })
      await tx.emailInvitation.create({
        data: {
          fromUserId: params.fromUserId,
          fromAccountId: params.fromAccountId,
          personId: params.personId,
          toEmailHash: params.toEmailHash,
          toEmailHint: params.toEmailHint,
        },
      })
    })
  }

  async dismiss(accountId: string, invitationId: string, dismissedAt: Date): Promise<boolean> {
    const existing = await this.prisma.emailInvitation.findFirst({
      where: { id: invitationId, fromAccountId: accountId },
      select: { id: true, dismissedAt: true },
    })
    if (existing === null) {
      return false
    }
    if (existing.dismissedAt === null) {
      await this.prisma.emailInvitation.update({
        where: { id: existing.id },
        data: { dismissedAt },
      })
    }
    return true
  }
}
