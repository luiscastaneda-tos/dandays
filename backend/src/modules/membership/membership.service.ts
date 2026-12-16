import {
  UNCONFIGURED_PAYMENT_GATEWAY,
  type PaymentGateway,
} from '../../shared/billing/payment-gateway'
import { AppError } from '../../shared/errors/app-error'
import { logger, serializeError } from '../../shared/logger/logger'
import {
  NOOP_NOTIFICATIONS_PUBLISHER,
  type NotificationsPublisher,
} from '../../shared/notifications/notifications-publisher'
import {
  applyViewerOverride,
  EMPTY_VIEWER_IDENTITY_RESOLVER,
  type ViewerIdentityResolver,
} from '../../shared/persons/viewer-identity-resolver'
import { AVATAR_READ_URL_TTL_SECONDS } from '../../shared/storage/avatar'
import type { FileStorage } from '../../shared/storage/file-storage'
import type { MembershipRepository } from './membership.repository'
import type {
  InvitablePerson,
  MembershipCatalog,
  MembershipSummary,
  SentFamilyInvitation,
  StoredUserIdentity,
} from './membership.types'

export class MembershipService {
  constructor(
    private readonly repository: MembershipRepository,
    private readonly avatars: FileStorage,
    private readonly identityResolver: ViewerIdentityResolver = EMPTY_VIEWER_IDENTITY_RESOLVER,
    private readonly notifications: NotificationsPublisher = NOOP_NOTIFICATIONS_PUBLISHER,
    private readonly gateway: PaymentGateway = UNCONFIGURED_PAYMENT_GATEWAY,
  ) {}

  async getSummary(accountId: string, viewerUserId: string): Promise<MembershipSummary> {
    const ctx = await this.repository.getMembershipContext(accountId, viewerUserId)
    if (ctx === null) {
      throw new AppError('NOT_FOUND', { resource: 'membership' })
    }

    const otherUserIds = [
      ...new Set(
        [
          ctx.owner.userId,
          ...ctx.members.map((m) => m.user.userId),
          ...ctx.sentInvitations.map((inv) => inv.user.userId),
          ...ctx.receivedInvitations.map((inv) => inv.from.userId),
        ].filter((id) => id !== '' && id !== viewerUserId),
      ),
    ]
    const overrides = await this.identityResolver.findOverridesByAccount(accountId, otherUserIds)

    const resolveIdentity = (identity: StoredUserIdentity) =>
      identity.userId === viewerUserId
        ? { displayName: identity.displayName, avatarPath: identity.avatarPath }
        : applyViewerOverride(identity, overrides.get(identity.userId))

    const resolvedOwner = resolveIdentity(ctx.owner)
    const resolvedMembers = ctx.members.map((member) => ({
      member,
      identity: resolveIdentity(member.user),
    }))
    const resolvedSent = ctx.sentInvitations.map((inv) => ({
      inv,
      identity: resolveIdentity(inv.user),
    }))
    const resolvedReceived = ctx.receivedInvitations.map((inv) => ({
      inv,
      identity: resolveIdentity(inv.from),
    }))

    const avatarPaths = [
      resolvedOwner.avatarPath,
      ...resolvedMembers.map((entry) => entry.identity.avatarPath),
      ...resolvedSent.map((entry) => entry.identity.avatarPath),
      ...resolvedReceived.map((entry) => entry.identity.avatarPath),
    ].filter((path): path is string => path !== null)

    const signedUrls = await this.avatars.createSignedReadUrls(
      avatarPaths,
      AVATAR_READ_URL_TTL_SECONDS,
    )
    const sign = (path: string | null): string | null =>
      path === null ? null : (signedUrls.get(path) ?? null)

    const extraBytes = ctx.addons.reduce(
      (sum, item) => sum + (item.limitKey === 'storage_bytes' ? item.bytes * item.quantity : 0),
      0,
    )
    const planBytes = ctx.plan.storageBytes
    const limitBytes = planBytes + extraBytes
    const usedBytes = ctx.members.reduce((sum, member) => sum + member.usedBytes, 0)
    const isMultiAccount = ctx.plan.maxAccounts > 1

    const byMember = isMultiAccount
      ? resolvedMembers
          .map(({ member, identity }) => ({
            userId: member.user.userId,
            displayName: identity.displayName,
            avatarUrl: sign(identity.avatarPath),
            usedBytes: member.usedBytes,
            isMe: member.user.userId === viewerUserId,
          }))
          .sort((a, b) => b.usedBytes - a.usedBytes)
      : []

    const billing =
      ctx.role === 'owner' && ctx.stripeSubscriptionId !== null && this.gateway.isConfigured()
        ? await this.gateway.getSubscriptionBillingSummary(
            ctx.stripeSubscriptionId,
            ctx.stripeCustomerId,
          )
        : null

    return {
      role: ctx.role,
      plan: {
        key: ctx.plan.key,
        name: ctx.plan.name,
        status: ctx.plan.status,
        interval: ctx.plan.interval,
        currentPeriodEnd: ctx.plan.currentPeriodEnd,
        cancelAtPeriodEnd: ctx.plan.cancelAtPeriodEnd,
      },
      owner: {
        userId: ctx.owner.userId,
        displayName: resolvedOwner.displayName,
        avatarUrl: sign(resolvedOwner.avatarPath),
      },
      storage: {
        usedBytes,
        limitBytes,
        planBytes,
        extraBytes,
        byMember,
      },
      seats: {
        used: ctx.members.length,
        pending: ctx.role === 'owner' ? ctx.sentInvitations.length : 0,
        max: ctx.plan.maxAccounts,
      },
      members: isMultiAccount
        ? resolvedMembers.map(({ member, identity }) => ({
            userId: member.user.userId,
            username: member.user.username,
            displayName: identity.displayName,
            avatarUrl: sign(identity.avatarPath),
            role: member.role,
            joinedAt: member.joinedAt,
          }))
        : [],
      invitations: resolvedSent.map(({ inv, identity }) => ({
        id: inv.id,
        user: {
          userId: inv.user.userId,
          username: inv.user.username,
          displayName: identity.displayName,
          avatarUrl: sign(identity.avatarPath),
        },
        sentAt: inv.sentAt,
      })),
      receivedInvitations: resolvedReceived.map(({ inv, identity }) => ({
        id: inv.id,
        from: {
          userId: inv.from.userId,
          displayName: identity.displayName,
          avatarUrl: sign(identity.avatarPath),
        },
        planName: inv.planName,
        sentAt: inv.sentAt,
        blockedReason: ctx.blockedReason,
      })),
      addons: ctx.addons.map((item) => ({
        id: item.id,
        addonKey: item.addonKey,
        name: item.name,
        bytes: item.bytes,
        quantity: item.quantity,
        cancelAtPeriodEnd: item.cancelAtPeriodEnd,
        since: item.since,
      })),
      canAddStorage: ctx.role === 'owner' && ctx.plan.hasStorageAddonsFeature,
      billingEnabled: this.gateway.isConfigured(),
      billing,
    }
  }

  async getCatalog(): Promise<MembershipCatalog> {
    return await this.repository.getCatalog()
  }

  async listInvitablePersons(
    accountId: string,
    viewerUserId: string,
  ): Promise<{ readonly items: readonly InvitablePerson[] }> {
    const result = await this.repository.listInvitablePersons(accountId, viewerUserId)
    switch (result.status) {
      case 'not_owner':
        throw new AppError('NOT_SUBSCRIPTION_OWNER')
      case 'feature_not_in_plan':
        throw new AppError('FEATURE_NOT_IN_PLAN', { feature: 'storage_addons' })
      case 'ok':
        break
    }
    const avatarPaths = result.items
      .map((item) => item.avatarPath)
      .filter((path): path is string => path !== null)
    const signedUrls = await this.avatars.createSignedReadUrls(
      avatarPaths,
      AVATAR_READ_URL_TTL_SECONDS,
    )
    return {
      items: result.items.map((item) => ({
        personId: item.personId,
        userId: item.userId,
        username: item.username,
        displayName: item.displayName,
        relationship: item.relationship,
        avatarUrl: item.avatarPath === null ? null : (signedUrls.get(item.avatarPath) ?? null),
        status: item.status,
      })),
    }
  }

  async createInvitation(
    accountId: string,
    actorUserId: string,
    personId: string,
  ): Promise<SentFamilyInvitation> {
    const outcome = await this.repository.createInvitation({ accountId, actorUserId, personId })
    switch (outcome.status) {
      case 'not_owner':
        throw new AppError('NOT_SUBSCRIPTION_OWNER')
      case 'feature_not_in_plan':
        throw new AppError('FEATURE_NOT_IN_PLAN', { feature: 'storage_addons' })
      case 'person_not_found':
        throw new AppError('NOT_FOUND', { resource: 'person' })
      case 'person_not_linked':
        throw new AppError('PERSON_NOT_LINKED')
      case 'already_in_plan':
        throw new AppError('ALREADY_IN_PLAN')
      case 'invitation_pending':
        throw new AppError('FAMILY_INVITATION_PENDING')
      case 'seats_full':
        throw new AppError('PLAN_LIMIT_REACHED', {
          limit: 'accounts',
          used: outcome.used,
          max: outcome.max,
        })
      case 'created':
        break
    }

    await this.safePublish({
      type: 'family_invitation_received',
      userId: outcome.toUserId,
      actorUserId,
      invitationId: outcome.invitation.id,
    })

    const overrides = await this.identityResolver.findOverridesByAccount(accountId, [
      outcome.invitation.user.userId,
    ])
    const resolved = applyViewerOverride(
      outcome.invitation.user,
      overrides.get(outcome.invitation.user.userId),
    )
    const avatarUrl =
      resolved.avatarPath === null
        ? null
        : await this.avatars.createSignedReadUrl(resolved.avatarPath, AVATAR_READ_URL_TTL_SECONDS)

    return {
      id: outcome.invitation.id,
      user: {
        userId: outcome.invitation.user.userId,
        username: outcome.invitation.user.username,
        displayName: resolved.displayName,
        avatarUrl,
      },
      sentAt: outcome.invitation.sentAt,
    }
  }

  async cancelInvitation(accountId: string, invitationId: string): Promise<void> {
    const outcome = await this.repository.cancelInvitation(accountId, invitationId)
    switch (outcome.status) {
      case 'not_owner':
        throw new AppError('NOT_SUBSCRIPTION_OWNER')
      case 'not_found':
        throw new AppError('NOT_FOUND', { resource: 'family_invitation' })
      case 'not_pending':
        throw new AppError('FAMILY_INVITATION_NOT_PENDING')
      case 'canceled':
        return
    }
  }

  async acceptInvitation(
    accountId: string,
    viewerUserId: string,
    invitationId: string,
  ): Promise<MembershipSummary> {
    const outcome = await this.repository.acceptInvitation(accountId, viewerUserId, invitationId)
    switch (outcome.status) {
      case 'not_found':
        throw new AppError('NOT_FOUND', { resource: 'family_invitation' })
      case 'not_pending':
        throw new AppError('FAMILY_INVITATION_NOT_PENDING')
      case 'has_paid_plan':
        throw new AppError('HAS_PAID_PLAN')
      case 'already_in_another_family':
        throw new AppError('ALREADY_IN_ANOTHER_FAMILY')
      case 'seats_full':
        throw new AppError('PLAN_LIMIT_REACHED', {
          limit: 'accounts',
          used: outcome.used,
          max: outcome.max,
        })
      case 'accepted':
        break
    }

    if (outcome.ownerUserId !== '' && outcome.ownerUserId !== viewerUserId) {
      await this.safePublish({
        type: 'family_invitation_accepted',
        userId: outcome.ownerUserId,
        actorUserId: viewerUserId,
        subscriptionId: outcome.subscriptionId,
      })
    }

    return await this.getSummary(accountId, viewerUserId)
  }

  async declineInvitation(viewerUserId: string, invitationId: string): Promise<void> {
    const outcome = await this.repository.declineInvitation(viewerUserId, invitationId)
    switch (outcome.status) {
      case 'not_found':
        throw new AppError('NOT_FOUND', { resource: 'family_invitation' })
      case 'not_pending':
        throw new AppError('FAMILY_INVITATION_NOT_PENDING')
      case 'declined':
        return
    }
  }

  async removeMember(
    ownerAccountId: string,
    ownerUserId: string,
    targetUserId: string,
  ): Promise<void> {
    const outcome = await this.repository.removeMember(ownerAccountId, ownerUserId, targetUserId)
    switch (outcome.status) {
      case 'not_owner':
        throw new AppError('NOT_SUBSCRIPTION_OWNER')
      case 'cannot_remove_owner':
        throw new AppError('CANNOT_REMOVE_OWNER')
      case 'not_found':
        throw new AppError('NOT_FOUND', { resource: 'member' })
      case 'removed':
        break
    }

    await this.safePublish({
      type: 'family_member_removed',
      userId: outcome.removedUserId,
      actorUserId: ownerUserId,
      subscriptionId: outcome.subscriptionId,
    })
  }

  async leavePlan(memberAccountId: string, memberUserId: string): Promise<void> {
    const outcome = await this.repository.leavePlan(memberAccountId, memberUserId)
    switch (outcome.status) {
      case 'not_found':
        throw new AppError('NOT_FOUND', { resource: 'membership' })
      case 'cannot_leave_as_owner':
        throw new AppError('CANNOT_REMOVE_OWNER')
      case 'left':
        break
    }

    if (outcome.ownerUserId !== '' && outcome.ownerUserId !== memberUserId) {
      await this.safePublish({
        type: 'family_member_left',
        userId: outcome.ownerUserId,
        actorUserId: memberUserId,
        subscriptionId: outcome.subscriptionId,
      })
    }
  }

  private async safePublish(
    event: Parameters<NotificationsPublisher['publish']>[0],
  ): Promise<void> {
    try {
      await this.notifications.publish(event)
    } catch (error: unknown) {
      logger.warn('Failed to publish membership notification', {
        eventType: event.type,
        error: serializeError(error),
      })
    }
  }
}
