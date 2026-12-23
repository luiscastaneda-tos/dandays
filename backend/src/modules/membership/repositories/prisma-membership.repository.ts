import { Prisma, type PrismaClient } from '../../../generated/prisma/client'
import {
  FEATURE_KEYS,
  LIMIT_KEYS,
  type FeatureKey,
  type LimitKey,
} from '../../../shared/entitlements/entitlement-keys'
import type { MembershipRepository } from '../membership.repository'
import type {
  AcceptInvitationOutcome,
  CancelInvitationOutcome,
  CatalogAddon,
  CatalogPlan,
  CreateInvitationOutcome,
  DeclineInvitationOutcome,
  InvitablePersonStatus,
  LeavePlanOutcome,
  MembershipCatalog,
  ReceivedInvitationBlockedReason,
  RemoveMemberOutcome,
  StoredInvitablePerson,
  StoredMembershipContext,
  StoredMemberUsage,
  StoredUserIdentity,
} from '../membership.types'

function isFeatureKey(value: string): value is FeatureKey {
  return (FEATURE_KEYS as readonly string[]).includes(value)
}

function isLimitKey(value: string): value is LimitKey {
  return (LIMIT_KEYS as readonly string[]).includes(value)
}

function isUniqueViolation(error: unknown): boolean {
  return error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002'
}

const PLAN_SORT_ORDER: Readonly<Record<string, number>> = {
  free: 0,
  personal: 1,
  family: 2,
}

const FALLBACK_USER: StoredUserIdentity = {
  userId: '',
  username: '',
  displayName: '',
  avatarPath: null,
}

async function moveAccountToFreePlan(tx: Prisma.TransactionClient, accountId: string) {
  const freePlan = await tx.plan.findUnique({
    where: { key: 'free' },
    select: { id: true },
  })
  if (freePlan === null) {
    throw new Error('Free plan is missing from plans table')
  }
  const existingFree = await tx.subscription.findFirst({
    where: { ownerAccountId: accountId, planId: freePlan.id },
    orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
    select: { id: true },
  })
  let targetSubscriptionId: string
  if (existingFree !== null) {
    await tx.subscription.update({
      where: { id: existingFree.id },
      data: {
        status: 'active',
        cancelAtPeriodEnd: false,
      },
    })
    targetSubscriptionId = existingFree.id
  } else {
    const created = await tx.subscription.create({
      data: {
        planId: freePlan.id,
        ownerAccountId: accountId,
        status: 'active',
      },
      select: { id: true },
    })
    targetSubscriptionId = created.id
  }
  await tx.subscriptionAccount.upsert({
    where: { accountId },
    update: { subscriptionId: targetSubscriptionId },
    create: { accountId, subscriptionId: targetSubscriptionId },
  })
}

export class PrismaMembershipRepository implements MembershipRepository {
  constructor(private readonly prisma: PrismaClient) {}

  async getMembershipContext(
    accountId: string,
    viewerUserId: string,
  ): Promise<StoredMembershipContext | null> {
    const coverage = await this.prisma.subscriptionAccount.findUnique({
      where: { accountId },
      select: {
        subscriptionId: true,
        subscription: {
          select: {
            id: true,
            ownerAccountId: true,
            stripeCustomerId: true,
            stripeSubscriptionId: true,
            status: true,
            billingInterval: true,
            currentPeriodEnd: true,
            cancelAtPeriodEnd: true,
            plan: {
              select: {
                key: true,
                name: true,
                limits: { select: { limitKey: true, value: true } },
                features: { select: { featureKey: true } },
              },
            },
            accounts: {
              orderBy: [{ createdAt: 'asc' }, { accountId: 'asc' }],
              select: {
                accountId: true,
                createdAt: true,
                account: {
                  select: {
                    members: {
                      where: { role: 'owner' },
                      orderBy: { createdAt: 'asc' },
                      take: 1,
                      select: {
                        user: {
                          select: {
                            id: true,
                            username: true,
                            displayName: true,
                            avatarPath: true,
                          },
                        },
                      },
                    },
                  },
                },
              },
            },
            addons: {
              orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
              select: {
                id: true,
                quantity: true,
                cancelAtPeriodEnd: true,
                createdAt: true,
                addon: {
                  select: {
                    key: true,
                    name: true,
                    limitKey: true,
                    value: true,
                  },
                },
              },
            },
            familyInvitations: {
              where: { status: 'pending' },
              orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
              select: {
                id: true,
                createdAt: true,
                toUser: {
                  select: {
                    id: true,
                    username: true,
                    displayName: true,
                    avatarPath: true,
                  },
                },
              },
            },
          },
        },
      },
    })
    if (coverage === null) {
      return null
    }
    const sub = coverage.subscription
    const isOwner = sub.ownerAccountId === accountId
    const memberAccountIds = sub.accounts.map((entry) => entry.accountId)

    const [usageByAccount, receivedRows] = await Promise.all([
      this.fetchStorageByAccount(memberAccountIds),
      this.prisma.familyInvitation.findMany({
        where: { toUserId: viewerUserId, status: 'pending' },
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
        select: {
          id: true,
          createdAt: true,
          fromUser: {
            select: { id: true, username: true, displayName: true, avatarPath: true },
          },
          subscription: {
            select: {
              status: true,
              plan: { select: { name: true, limits: { select: { limitKey: true, value: true } } } },
            },
          },
        },
      }),
    ])

    let storageBytes = 0
    let maxAccounts = 1
    for (const limit of sub.plan.limits) {
      if (limit.limitKey === 'storage_bytes') {
        storageBytes = Number(limit.value)
      } else if (limit.limitKey === 'accounts') {
        maxAccounts = Number(limit.value)
      }
    }
    const hasStorageAddonsFeature = sub.plan.features.some(
      (feature) => feature.featureKey === 'storage_addons',
    )

    const members: StoredMemberUsage[] = []
    let ownerIdentity: StoredUserIdentity = FALLBACK_USER
    for (const entry of sub.accounts) {
      const userRow = entry.account.members[0]?.user
      const identity: StoredUserIdentity =
        userRow === undefined
          ? FALLBACK_USER
          : {
              userId: userRow.id,
              username: userRow.username,
              displayName: userRow.displayName,
              avatarPath: userRow.avatarPath,
            }
      const memberRole = entry.accountId === sub.ownerAccountId ? 'owner' : 'member'
      if (memberRole === 'owner') {
        ownerIdentity = identity
      }
      members.push({
        accountId: entry.accountId,
        user: identity,
        role: memberRole,
        joinedAt: entry.createdAt.toISOString(),
        usedBytes: usageByAccount.get(entry.accountId) ?? 0,
      })
    }

    if (ownerIdentity.userId === '') {
      const ownerMember = await this.prisma.accountMember.findFirst({
        where: { accountId: sub.ownerAccountId, role: 'owner' },
        orderBy: { createdAt: 'asc' },
        select: {
          user: { select: { id: true, username: true, displayName: true, avatarPath: true } },
        },
      })
      if (ownerMember !== null) {
        ownerIdentity = {
          userId: ownerMember.user.id,
          username: ownerMember.user.username,
          displayName: ownerMember.user.displayName,
          avatarPath: ownerMember.user.avatarPath,
        }
      }
    }

    const isPaidActive =
      sub.plan.key !== 'free' && (sub.status === 'active' || sub.status === 'past_due')
    const blockedReason: ReceivedInvitationBlockedReason = !isOwner
      ? 'other_family_plan'
      : isPaidActive
        ? 'paid_plan'
        : 'none'

    const validReceived = receivedRows.filter((inv) => {
      const subActive =
        inv.subscription.status === 'active' || inv.subscription.status === 'past_due'
      const accountsLimit = inv.subscription.plan.limits.find(
        (limit) => limit.limitKey === 'accounts',
      )
      return subActive && Number(accountsLimit?.value ?? 1n) > 1
    })

    return {
      subscriptionId: sub.id,
      stripeCustomerId: sub.stripeCustomerId,
      stripeSubscriptionId: sub.stripeSubscriptionId,
      role: isOwner ? 'owner' : 'member',
      plan: {
        key: sub.plan.key,
        name: sub.plan.name,
        status: sub.status,
        interval: sub.billingInterval,
        currentPeriodEnd: sub.currentPeriodEnd === null ? null : sub.currentPeriodEnd.toISOString(),
        cancelAtPeriodEnd: sub.cancelAtPeriodEnd,
        storageBytes,
        maxAccounts,
        hasStorageAddonsFeature,
      },
      owner: ownerIdentity,
      members,
      sentInvitations: isOwner
        ? sub.familyInvitations.map((inv) => ({
            id: inv.id,
            user: {
              userId: inv.toUser.id,
              username: inv.toUser.username,
              displayName: inv.toUser.displayName,
              avatarPath: inv.toUser.avatarPath,
            },
            sentAt: inv.createdAt.toISOString(),
          }))
        : [],
      receivedInvitations: validReceived.map((inv) => ({
        id: inv.id,
        from: {
          userId: inv.fromUser.id,
          username: inv.fromUser.username,
          displayName: inv.fromUser.displayName,
          avatarPath: inv.fromUser.avatarPath,
        },
        planName: inv.subscription.plan.name,
        sentAt: inv.createdAt.toISOString(),
      })),
      addons: sub.addons.map((item) => ({
        id: item.id,
        addonKey: item.addon.key,
        name: item.addon.name,
        limitKey: item.addon.limitKey,
        bytes: item.addon.limitKey === 'storage_bytes' ? Number(item.addon.value) : 0,
        quantity: item.quantity,
        cancelAtPeriodEnd: item.cancelAtPeriodEnd,
        since: item.createdAt.toISOString(),
      })),
      blockedReason,
    }
  }

  async getCatalog(): Promise<MembershipCatalog> {
    const [planRows, addonRows] = await Promise.all([
      this.prisma.plan.findMany({
        select: {
          id: true,
          key: true,
          name: true,
          limits: { select: { limitKey: true, value: true } },
          features: { select: { featureKey: true } },
          prices: {
            where: { active: true },
            orderBy: [{ interval: 'asc' }, { amountCents: 'asc' }],
            select: { id: true, interval: true, amountCents: true, currency: true },
          },
        },
      }),
      this.prisma.addon.findMany({
        where: { active: true },
        orderBy: [{ sortOrder: 'asc' }, { value: 'asc' }],
        select: {
          id: true,
          key: true,
          name: true,
          limitKey: true,
          value: true,
          prices: {
            where: { active: true },
            orderBy: [{ interval: 'asc' }, { amountCents: 'asc' }],
            select: { id: true, interval: true, amountCents: true, currency: true },
          },
        },
      }),
    ])

    const plans: CatalogPlan[] = planRows
      .slice()
      .sort((a, b) => (PLAN_SORT_ORDER[a.key] ?? 99) - (PLAN_SORT_ORDER[b.key] ?? 99))
      .map((plan) => {
        const limits: Partial<Record<LimitKey, number>> = {}
        for (const entry of plan.limits) {
          if (isLimitKey(entry.limitKey)) {
            limits[entry.limitKey] = Number(entry.value)
          }
        }
        const features: FeatureKey[] = plan.features
          .map((entry) => entry.featureKey)
          .filter(isFeatureKey)
        return {
          id: plan.id,
          key: plan.key,
          name: plan.name,
          limits,
          features,
          prices: plan.prices.map((price) => ({
            id: price.id,
            interval: price.interval,
            amountCents: price.amountCents,
            currency: price.currency.trim().toLowerCase(),
          })),
        }
      })

    const addons: CatalogAddon[] = addonRows.flatMap((addon) => {
      if (!isLimitKey(addon.limitKey)) {
        return []
      }
      return [
        {
          id: addon.id,
          key: addon.key,
          name: addon.name,
          limitKey: addon.limitKey,
          value: Number(addon.value),
          prices: addon.prices.map((price) => ({
            id: price.id,
            interval: price.interval,
            amountCents: price.amountCents,
            currency: price.currency.trim().toLowerCase(),
          })),
        },
      ]
    })

    return { plans, addons }
  }

  async listInvitablePersons(
    accountId: string,
    viewerUserId: string,
  ): Promise<
    | { readonly status: 'ok'; readonly items: readonly StoredInvitablePerson[] }
    | { readonly status: 'not_owner' }
    | { readonly status: 'feature_not_in_plan' }
  > {
    const coverage = await this.prisma.subscriptionAccount.findUnique({
      where: { accountId },
      select: {
        subscriptionId: true,
        subscription: {
          select: {
            ownerAccountId: true,
            status: true,
            plan: {
              select: { limits: { where: { limitKey: 'accounts' }, select: { value: true } } },
            },
            accounts: {
              select: {
                account: {
                  select: {
                    members: { where: { role: 'owner' }, select: { userId: true }, take: 1 },
                  },
                },
              },
            },
            familyInvitations: {
              where: { status: 'pending' },
              select: { toUserId: true },
            },
          },
        },
      },
    })
    if (coverage?.subscription.ownerAccountId !== accountId) {
      return { status: 'not_owner' }
    }
    const maxAccounts = Number(coverage.subscription.plan.limits[0]?.value ?? 1n)
    if (
      maxAccounts <= 1 ||
      (coverage.subscription.status !== 'active' && coverage.subscription.status !== 'past_due')
    ) {
      return { status: 'feature_not_in_plan' }
    }

    const inPlanUserIds = new Set<string>(
      coverage.subscription.accounts.flatMap((entry) =>
        entry.account.members[0] === undefined ? [] : [entry.account.members[0].userId],
      ),
    )
    inPlanUserIds.add(viewerUserId)
    const invitedUserIds = new Set(
      coverage.subscription.familyInvitations.map((inv) => inv.toUserId),
    )

    const persons = await this.prisma.person.findMany({
      where: { accountId, linkedUserId: { not: null } },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      select: {
        id: true,
        fullName: true,
        nickname: true,
        relationship: true,
        avatarPath: true,
        linkedUser: {
          select: { id: true, username: true, displayName: true, avatarPath: true },
        },
      },
    })

    const items: StoredInvitablePerson[] = []
    for (const person of persons) {
      const linked = person.linkedUser
      if (linked === null || linked.id === viewerUserId) {
        continue
      }
      const status: InvitablePersonStatus = inPlanUserIds.has(linked.id)
        ? 'in_plan'
        : invitedUserIds.has(linked.id)
          ? 'invited'
          : 'available'
      items.push({
        personId: person.id,
        userId: linked.id,
        username: linked.username,
        displayName: person.nickname ?? person.fullName ?? linked.displayName,
        relationship: person.relationship,
        avatarPath: person.avatarPath ?? linked.avatarPath,
        status,
      })
    }
    return { status: 'ok', items }
  }

  async createInvitation(params: {
    readonly accountId: string
    readonly actorUserId: string
    readonly personId: string
  }): Promise<CreateInvitationOutcome> {
    return this.prisma.$transaction(async (tx): Promise<CreateInvitationOutcome> => {
      const coverage = await tx.subscriptionAccount.findUnique({
        where: { accountId: params.accountId },
        select: {
          subscriptionId: true,
          subscription: {
            select: {
              id: true,
              ownerAccountId: true,
              status: true,
              plan: {
                select: {
                  limits: { where: { limitKey: 'accounts' }, select: { value: true } },
                },
              },
            },
          },
        },
      })
      if (coverage?.subscription.ownerAccountId !== params.accountId) {
        return { status: 'not_owner' }
      }
      const sub = coverage.subscription
      const maxAccounts = Number(sub.plan.limits[0]?.value ?? 1n)
      if (maxAccounts <= 1 || (sub.status !== 'active' && sub.status !== 'past_due')) {
        return { status: 'feature_not_in_plan' }
      }

      const lockKey = `membership_sub:${sub.id}`
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${lockKey}))`

      const person = await tx.person.findUnique({
        where: { id_accountId: { id: params.personId, accountId: params.accountId } },
        select: {
          id: true,
          linkedUserId: true,
          linkedUser: {
            select: { id: true, username: true, displayName: true, avatarPath: true },
          },
        },
      })
      if (person === null) {
        return { status: 'person_not_found' }
      }
      if (person.linkedUser === null || person.linkedUserId === null) {
        return { status: 'person_not_linked' }
      }
      const targetUser = person.linkedUser

      const [memberAccounts, pendingCount, existingPending] = await Promise.all([
        tx.subscriptionAccount.findMany({
          where: { subscriptionId: sub.id },
          select: {
            account: {
              select: {
                members: { where: { role: 'owner' }, select: { userId: true }, take: 1 },
              },
            },
          },
        }),
        tx.familyInvitation.count({
          where: { subscriptionId: sub.id, status: 'pending' },
        }),
        tx.familyInvitation.findFirst({
          where: { subscriptionId: sub.id, toUserId: targetUser.id, status: 'pending' },
          select: { id: true },
        }),
      ])

      const alreadyMember = memberAccounts.some(
        (entry) => entry.account.members[0]?.userId === targetUser.id,
      )
      if (alreadyMember || targetUser.id === params.actorUserId) {
        return { status: 'already_in_plan' }
      }
      if (existingPending !== null) {
        return { status: 'invitation_pending' }
      }
      const totalReserved = memberAccounts.length + pendingCount
      if (totalReserved >= maxAccounts) {
        return { status: 'seats_full', used: totalReserved, max: maxAccounts }
      }

      try {
        const created = await tx.familyInvitation.create({
          data: {
            subscriptionId: sub.id,
            fromUserId: params.actorUserId,
            toUserId: targetUser.id,
            status: 'pending',
          },
          select: { id: true, createdAt: true },
        })
        return {
          status: 'created',
          toUserId: targetUser.id,
          invitation: {
            id: created.id,
            user: {
              userId: targetUser.id,
              username: targetUser.username,
              displayName: targetUser.displayName,
              avatarPath: targetUser.avatarPath,
            },
            sentAt: created.createdAt.toISOString(),
          },
        }
      } catch (error) {
        if (isUniqueViolation(error)) {
          return { status: 'invitation_pending' }
        }
        throw error
      }
    })
  }

  async cancelInvitation(
    accountId: string,
    invitationId: string,
  ): Promise<CancelInvitationOutcome> {
    return this.prisma.$transaction(async (tx): Promise<CancelInvitationOutcome> => {
      const coverage = await tx.subscriptionAccount.findUnique({
        where: { accountId },
        select: {
          subscriptionId: true,
          subscription: { select: { ownerAccountId: true } },
        },
      })
      if (coverage?.subscription.ownerAccountId !== accountId) {
        return { status: 'not_owner' }
      }
      const invitation = await tx.familyInvitation.findUnique({
        where: { id: invitationId },
        select: { id: true, subscriptionId: true, status: true },
      })
      if (invitation?.subscriptionId !== coverage.subscriptionId) {
        return { status: 'not_found' }
      }
      if (invitation.status !== 'pending') {
        return { status: 'not_pending' }
      }
      await tx.familyInvitation.update({
        where: { id: invitation.id },
        data: { status: 'canceled' },
      })
      return { status: 'canceled' }
    })
  }

  async acceptInvitation(
    accountId: string,
    viewerUserId: string,
    invitationId: string,
  ): Promise<AcceptInvitationOutcome> {
    return this.prisma.$transaction(async (tx): Promise<AcceptInvitationOutcome> => {
      const invitation = await tx.familyInvitation.findUnique({
        where: { id: invitationId },
        select: {
          id: true,
          toUserId: true,
          status: true,
          subscriptionId: true,
        },
      })
      if (invitation?.toUserId !== viewerUserId) {
        return { status: 'not_found' }
      }
      if (invitation.status !== 'pending') {
        return { status: 'not_pending' }
      }

      const lockKey = `membership_sub:${invitation.subscriptionId}`
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${lockKey}))`

      const [freshInvitation, targetSub, callerCoverage] = await Promise.all([
        tx.familyInvitation.findUnique({
          where: { id: invitationId },
          select: { status: true },
        }),
        tx.subscription.findUnique({
          where: { id: invitation.subscriptionId },
          select: {
            id: true,
            status: true,
            ownerAccount: {
              select: {
                members: { where: { role: 'owner' }, select: { userId: true }, take: 1 },
              },
            },
            plan: {
              select: { limits: { where: { limitKey: 'accounts' }, select: { value: true } } },
            },
            _count: { select: { accounts: true } },
          },
        }),
        tx.subscriptionAccount.findUnique({
          where: { accountId },
          select: {
            subscriptionId: true,
            subscription: {
              select: {
                id: true,
                ownerAccountId: true,
                status: true,
                plan: { select: { key: true } },
              },
            },
          },
        }),
      ])

      if (freshInvitation?.status !== 'pending' || targetSub === null) {
        return { status: 'not_pending' }
      }
      const maxAccounts = Number(targetSub.plan.limits[0]?.value ?? 1n)
      const targetActive = targetSub.status === 'active' || targetSub.status === 'past_due'
      if (!targetActive || maxAccounts <= 1) {
        await tx.familyInvitation.update({
          where: { id: invitationId },
          data: { status: 'canceled' },
        })
        return { status: 'not_pending' }
      }

      if (callerCoverage !== null) {
        const callerSub = callerCoverage.subscription
        const callerIsOwner = callerSub.ownerAccountId === accountId
        if (!callerIsOwner && callerSub.id !== targetSub.id) {
          return { status: 'already_in_another_family' }
        }
        const callerHasActivePaid =
          callerIsOwner &&
          callerSub.plan.key !== 'free' &&
          (callerSub.status === 'active' || callerSub.status === 'past_due')
        if (callerHasActivePaid) {
          return { status: 'has_paid_plan' }
        }
      }

      if (targetSub._count.accounts >= maxAccounts) {
        return { status: 'seats_full', used: targetSub._count.accounts, max: maxAccounts }
      }

      await tx.familyInvitation.update({
        where: { id: invitationId },
        data: { status: 'accepted' },
      })

      if (
        callerCoverage !== null &&
        callerCoverage.subscription.ownerAccountId === accountId &&
        callerCoverage.subscription.plan.key === 'free'
      ) {
        await tx.subscription.update({
          where: { id: callerCoverage.subscription.id },
          data: { status: 'canceled' },
        })
      }

      await tx.subscriptionAccount.upsert({
        where: { accountId },
        update: { subscriptionId: targetSub.id },
        create: { accountId, subscriptionId: targetSub.id },
      })

      const ownerUserId = targetSub.ownerAccount.members[0]?.userId ?? ''
      return {
        status: 'accepted',
        ownerUserId,
        subscriptionId: targetSub.id,
      }
    })
  }

  async declineInvitation(
    viewerUserId: string,
    invitationId: string,
  ): Promise<DeclineInvitationOutcome> {
    const invitation = await this.prisma.familyInvitation.findUnique({
      where: { id: invitationId },
      select: { id: true, toUserId: true, status: true },
    })
    if (invitation?.toUserId !== viewerUserId) {
      return { status: 'not_found' }
    }
    if (invitation.status !== 'pending') {
      return { status: 'not_pending' }
    }
    await this.prisma.familyInvitation.update({
      where: { id: invitation.id },
      data: { status: 'declined' },
    })
    return { status: 'declined' }
  }

  async removeMember(
    ownerAccountId: string,
    ownerUserId: string,
    targetUserId: string,
  ): Promise<RemoveMemberOutcome> {
    return this.prisma.$transaction(async (tx): Promise<RemoveMemberOutcome> => {
      const coverage = await tx.subscriptionAccount.findUnique({
        where: { accountId: ownerAccountId },
        select: {
          subscriptionId: true,
          subscription: {
            select: {
              id: true,
              ownerAccountId: true,
              accounts: {
                select: {
                  accountId: true,
                  account: {
                    select: {
                      members: { where: { role: 'owner' }, select: { userId: true }, take: 1 },
                    },
                  },
                },
              },
            },
          },
        },
      })
      if (coverage?.subscription.ownerAccountId !== ownerAccountId) {
        return { status: 'not_owner' }
      }
      if (targetUserId === ownerUserId) {
        return { status: 'cannot_remove_owner' }
      }
      const targetEntry = coverage.subscription.accounts.find(
        (entry) => entry.account.members[0]?.userId === targetUserId,
      )
      if (targetEntry === undefined) {
        return { status: 'not_found' }
      }
      if (targetEntry.accountId === coverage.subscription.ownerAccountId) {
        return { status: 'cannot_remove_owner' }
      }
      await moveAccountToFreePlan(tx, targetEntry.accountId)
      return {
        status: 'removed',
        removedUserId: targetUserId,
        subscriptionId: coverage.subscription.id,
      }
    })
  }

  async leavePlan(memberAccountId: string, _memberUserId: string): Promise<LeavePlanOutcome> {
    return this.prisma.$transaction(async (tx): Promise<LeavePlanOutcome> => {
      const coverage = await tx.subscriptionAccount.findUnique({
        where: { accountId: memberAccountId },
        select: {
          subscriptionId: true,
          subscription: {
            select: {
              id: true,
              ownerAccountId: true,
              ownerAccount: {
                select: {
                  members: { where: { role: 'owner' }, select: { userId: true }, take: 1 },
                },
              },
            },
          },
        },
      })
      if (coverage === null) {
        return { status: 'not_found' }
      }
      if (coverage.subscription.ownerAccountId === memberAccountId) {
        return { status: 'cannot_leave_as_owner' }
      }
      await moveAccountToFreePlan(tx, memberAccountId)
      return {
        status: 'left',
        ownerUserId: coverage.subscription.ownerAccount.members[0]?.userId ?? '',
        subscriptionId: coverage.subscription.id,
      }
    })
  }

  private async fetchStorageByAccount(
    accountIds: readonly string[],
  ): Promise<ReadonlyMap<string, number>> {
    if (accountIds.length === 0) {
      return new Map()
    }
    const idParams = accountIds.map((id) => Prisma.sql`${id}::uuid`)
    const rows = await this.prisma.$queryRaw<{ accountId: string; usedBytes: bigint }[]>`
      SELECT m."account_id" AS "accountId", COALESCE(SUM(me."size_bytes"), 0)::bigint AS "usedBytes"
      FROM "memories" m
      INNER JOIN "media" me ON me."memory_id" = m."id"
      WHERE m."account_id" IN (${Prisma.join(idParams)})
        AND me."status" IN ('ready', 'pending')
      GROUP BY m."account_id"
    `
    return new Map(rows.map((row) => [row.accountId, Number(row.usedBytes)]))
  }
}
