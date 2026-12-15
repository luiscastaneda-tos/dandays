import type { PrismaClient } from '../generated/prisma/client'
import type { AccountResolver } from '../shared/auth/account-context'
import { AppError } from '../shared/errors/app-error'

export class PrismaAccountResolver implements AccountResolver {
  constructor(private readonly prisma: PrismaClient) {}

  async getAccountIdOfUser(userId: string): Promise<string> {
    const membership = await this.prisma.accountMember.findFirst({
      where: { userId, role: 'owner', account: { type: 'personal' } },
      orderBy: { createdAt: 'asc' },
      select: { accountId: true },
    })
    if (membership === null) {
      throw new AppError('ONBOARDING_REQUIRED')
    }
    return membership.accountId
  }
}
