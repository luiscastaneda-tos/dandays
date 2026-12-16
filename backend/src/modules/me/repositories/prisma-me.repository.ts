import { Prisma, type PrismaClient } from '../../../generated/prisma/client'
import type { MeRepository } from '../me.repository'
import type {
  CreateProfileResult,
  NewProfile,
  StoredPrivacy,
  StoredProfile,
  UpdatePrivacyChanges,
  UpdateProfileChanges,
  UpdateProfileResult,
} from '../me.service'

const UNIQUE_VIOLATION = 'P2002'
const RECORD_NOT_FOUND = 'P2025'

function isUniqueViolation(error: unknown): boolean {
  return error instanceof Prisma.PrismaClientKnownRequestError && error.code === UNIQUE_VIOLATION
}

function isNotFoundError(error: unknown): boolean {
  return error instanceof Prisma.PrismaClientKnownRequestError && error.code === RECORD_NOT_FOUND
}

export class PrismaMeRepository implements MeRepository {
  constructor(private readonly prisma: PrismaClient) {}

  async findProfile(userId: string): Promise<StoredProfile | null> {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        username: true,
        displayName: true,
        avatarPath: true,
        emailHash: true,
        createdAt: true,
        memberships: {
          where: { role: 'owner', account: { type: 'personal' } },
          orderBy: { createdAt: 'asc' },
          take: 1,
          select: {
            account: {
              select: {
                id: true,
                name: true,
                subscriptionAccount: {
                  select: {
                    subscription: { select: { plan: { select: { key: true, name: true } } } },
                  },
                },
              },
            },
          },
        },
      },
    })
    if (user === null) {
      return null
    }
    const account = user.memberships[0]?.account
    const plan = account?.subscriptionAccount?.subscription.plan
    if (account === undefined || plan === undefined) {
      throw new Error(`User ${userId} has no personal account covered by a subscription.`)
    }
    return {
      id: user.id,
      username: user.username,
      displayName: user.displayName,
      avatarPath: user.avatarPath,
      emailHash: user.emailHash,
      createdAt: user.createdAt.toISOString(),
      account: { id: account.id, name: account.name, plan: { key: plan.key, name: plan.name } },
    }
  }

  async isUsernameTaken(username: string): Promise<boolean> {
    const user = await this.prisma.user.findUnique({ where: { username }, select: { id: true } })
    return user !== null
  }

  async findExistingUsernames(usernames: readonly string[]): Promise<ReadonlySet<string>> {
    if (usernames.length === 0) {
      return new Set()
    }
    const rows = await this.prisma.user.findMany({
      where: { username: { in: [...usernames] } },
      select: { username: true },
    })
    return new Set(rows.map((row) => row.username))
  }

  async createProfile(profile: NewProfile): Promise<CreateProfileResult> {
    try {
      await this.prisma.$transaction(async (tx) => {
        const plan = await tx.plan.findUniqueOrThrow({
          where: { key: profile.planKey },
          select: { id: true },
        })
        await tx.user.create({
          data: {
            id: profile.userId,
            username: profile.username,
            displayName: profile.displayName,
            avatarPath: profile.avatarPath,
            emailHash: profile.emailHash,
          },
        })
        const account = await tx.account.create({
          data: {
            type: 'personal',
            name: profile.accountName,
            members: { create: { userId: profile.userId, role: 'owner' } },
          },
          select: { id: true },
        })
        await tx.subscription.create({
          data: {
            planId: plan.id,
            ownerAccountId: account.id,
            accounts: { create: { accountId: account.id } },
          },
        })
      })
    } catch (error) {
      const conflict = isUniqueViolation(error) ? await this.conflictOf(profile) : null
      if (conflict === null) {
        throw error
      }
      return conflict
    }
    const created = await this.findProfile(profile.userId)
    if (created === null) {
      throw new Error(
        `The profile of user ${profile.userId} was not found right after creating it.`,
      )
    }
    return { status: 'created', profile: created }
  }

  async updateProfile(userId: string, changes: UpdateProfileChanges): Promise<UpdateProfileResult> {
    const existing = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { avatarPath: true },
    })
    if (existing === null) {
      return { status: 'not_found' }
    }

    const data: { displayName?: string; username?: string; avatarPath?: string | null } = {
      ...(changes.displayName !== undefined ? { displayName: changes.displayName } : {}),
      ...(changes.username !== undefined ? { username: changes.username } : {}),
      ...(changes.avatarPath !== undefined ? { avatarPath: changes.avatarPath } : {}),
    }

    if (Object.keys(data).length > 0) {
      try {
        await this.prisma.user.update({
          where: { id: userId },
          data,
        })
      } catch (error) {
        if (isUniqueViolation(error)) {
          return { status: 'username_taken' }
        }
        if (isNotFoundError(error)) {
          return { status: 'not_found' }
        }
        throw error
      }
    }

    const updated = await this.findProfile(userId)
    if (updated === null) {
      return { status: 'not_found' }
    }
    return {
      status: 'updated',
      profile: updated,
      previousAvatarPath: existing.avatarPath,
    }
  }

  async updateEmailHash(userId: string, emailHash: string): Promise<void> {
    await this.prisma.user.update({
      where: { id: userId },
      data: { emailHash },
    })
  }

  async findPrivacy(userId: string): Promise<StoredPrivacy | null> {
    const [user, pendingIncomingRequests] = await Promise.all([
      this.prisma.user.findUnique({
        where: { id: userId },
        select: {
          discoverableBy: true,
          acceptsLinkRequests: true,
          showNetwork: true,
        },
      }),
      this.prisma.personLinkRequest.count({
        where: { toUserId: userId, status: 'pending' },
      }),
    ])
    if (user === null) {
      return null
    }
    return {
      discoverableBy: user.discoverableBy,
      acceptsLinkRequests: user.acceptsLinkRequests,
      showNetwork: user.showNetwork,
      pendingIncomingRequests,
    }
  }

  async updatePrivacy(
    userId: string,
    changes: UpdatePrivacyChanges,
  ): Promise<StoredPrivacy | null> {
    const data: Prisma.UserUpdateInput = {
      ...(changes.discoverableBy !== undefined ? { discoverableBy: changes.discoverableBy } : {}),
      ...(changes.acceptsLinkRequests !== undefined
        ? { acceptsLinkRequests: changes.acceptsLinkRequests }
        : {}),
      ...(changes.showNetwork !== undefined ? { showNetwork: changes.showNetwork } : {}),
    }
    try {
      const [user, pendingIncomingRequests] = await Promise.all([
        this.prisma.user.update({
          where: { id: userId },
          data,
          select: {
            discoverableBy: true,
            acceptsLinkRequests: true,
            showNetwork: true,
          },
        }),
        this.prisma.personLinkRequest.count({
          where: { toUserId: userId, status: 'pending' },
        }),
      ])
      return {
        discoverableBy: user.discoverableBy,
        acceptsLinkRequests: user.acceptsLinkRequests,
        showNetwork: user.showNetwork,
        pendingIncomingRequests,
      }
    } catch (error) {
      if (isNotFoundError(error)) {
        return null
      }
      throw error
    }
  }

  private async conflictOf(profile: NewProfile): Promise<CreateProfileResult | null> {
    const existing = await this.prisma.user.findUnique({
      where: { id: profile.userId },
      select: { id: true },
    })
    if (existing !== null) {
      return { status: 'already_onboarded' }
    }
    if (await this.isUsernameTaken(profile.username)) {
      return { status: 'username_taken' }
    }
    return null
  }
}
