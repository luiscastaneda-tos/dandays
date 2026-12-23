import { describe, expect, it, vi } from 'vitest'
import { AppError } from '../../shared/errors/app-error'
import type {
  NotificationEvent,
  NotificationsPublisher,
} from '../../shared/notifications/notifications-publisher'
import type { ViewerIdentityResolver } from '../../shared/persons/viewer-identity-resolver'
import type { FileStorage, SignedUpload } from '../../shared/storage/file-storage'
import type { MembershipRepository } from './membership.repository'
import { MembershipService } from './membership.service'
import type { StoredMembershipContext } from './membership.types'

const OWNER_ID = '11111111-1111-4111-8111-111111111111'
const MEMBER_ID = '22222222-2222-4222-8222-222222222222'
const ACCOUNT_ID = '33333333-3333-4333-8333-333333333333'
const MEMBER_ACCOUNT_ID = '44444444-4444-4444-8444-444444444444'
const SUB_ID = '55555555-5555-4555-8555-555555555555'
const INV_ID = '66666666-6666-4666-8666-666666666666'
const PERSON_ID = '77777777-7777-4777-8777-777777777777'

function createFakeStorage(): FileStorage {
  return {
    createSignedUploadUrl: (path: string): Promise<SignedUpload> =>
      Promise.resolve({ path, uploadUrl: `https://s.test/${path}`, token: 't' }),
    createSignedReadUrl: (path: string): Promise<string | null> =>
      Promise.resolve(`https://s.test/${path}`),
    createSignedReadUrls: (paths: readonly string[]): Promise<ReadonlyMap<string, string>> =>
      Promise.resolve(new Map(paths.map((p) => [p, `https://s.test/${p}`]))),
    stat: () => Promise.resolve(null),
    delete: () => Promise.resolve(),
  }
}

function createRepoMock(): {
  [K in keyof MembershipRepository]: ReturnType<typeof vi.fn<MembershipRepository[K]>>
} {
  return {
    getMembershipContext: vi.fn(),
    getCatalog: vi.fn(),
    listInvitablePersons: vi.fn(),
    createInvitation: vi.fn(),
    cancelInvitation: vi.fn(),
    acceptInvitation: vi.fn(),
    declineInvitation: vi.fn(),
    removeMember: vi.fn(),
    leavePlan: vi.fn(),
  }
}

const SAMPLE_FAMILY_CTX: StoredMembershipContext = {
  subscriptionId: SUB_ID,
  stripeCustomerId: null,
  stripeSubscriptionId: null,
  role: 'owner',
  plan: {
    key: 'family',
    name: 'Familiar',
    status: 'active',
    interval: 'year',
    currentPeriodEnd: '2027-01-12T00:00:00.000Z',
    cancelAtPeriodEnd: false,
    storageBytes: 100_000,
    maxAccounts: 4,
    hasStorageAddonsFeature: true,
  },
  owner: {
    userId: OWNER_ID,
    username: 'ana.ruiz',
    displayName: 'Ana Ruiz',
    avatarPath: 'users/ana/a.webp',
  },
  members: [
    {
      accountId: ACCOUNT_ID,
      user: {
        userId: OWNER_ID,
        username: 'ana.ruiz',
        displayName: 'Ana Ruiz',
        avatarPath: 'users/ana/a.webp',
      },
      role: 'owner',
      joinedAt: '2026-01-12T00:00:00.000Z',
      usedBytes: 30_000,
    },
    {
      accountId: MEMBER_ACCOUNT_ID,
      user: {
        userId: MEMBER_ID,
        username: 'diego.ruiz',
        displayName: 'Diego Ruiz',
        avatarPath: 'users/diego/d.webp',
      },
      role: 'member',
      joinedAt: '2026-02-03T00:00:00.000Z',
      usedBytes: 45_000,
    },
  ],
  sentInvitations: [],
  receivedInvitations: [],
  addons: [
    {
      id: '88888888-8888-4888-8888-888888888888',
      addonKey: 'storage_50gb',
      name: '+50 GB',
      limitKey: 'storage_bytes',
      bytes: 50_000,
      quantity: 2,
      cancelAtPeriodEnd: false,
      since: '2026-03-12T00:00:00.000Z',
    },
  ],
  blockedReason: 'paid_plan',
}

describe('MembershipService', () => {
  it('computes shared pool totals, addon extras, member sort order and viewer identity overrides', async () => {
    const repo = createRepoMock()
    repo.getMembershipContext.mockResolvedValue(SAMPLE_FAMILY_CTX)
    const identityResolver: ViewerIdentityResolver = {
      findOverridesByAccount: vi
        .fn()
        .mockResolvedValue(
          new Map([[MEMBER_ID, { nickname: 'Dieguito', fullName: null, avatarPath: null }]]),
        ),
      findOverridesByUser: vi.fn().mockResolvedValue(new Map()),
    }
    const service = new MembershipService(repo, createFakeStorage(), identityResolver)

    const summary = await service.getSummary(ACCOUNT_ID, OWNER_ID)

    expect(summary.storage.planBytes).toBe(100_000)
    expect(summary.storage.extraBytes).toBe(100_000)
    expect(summary.storage.limitBytes).toBe(200_000)
    expect(summary.storage.usedBytes).toBe(75_000)
    expect(summary.storage.byMember.map((m) => [m.displayName, m.usedBytes, m.isMe])).toEqual([
      ['Dieguito', 45_000, false],
      ['Ana Ruiz', 30_000, true],
    ])
    expect(summary.canAddStorage).toBe(true)
    expect(summary.billing).toBeNull()
  })

  it('publishes family_invitation_received on invite and maps seat limits and conflicts', async () => {
    const repo = createRepoMock()
    const events: NotificationEvent[] = []
    const publisher: NotificationsPublisher = {
      publish: (event) => {
        events.push(event)
        return Promise.resolve()
      },
    }
    const service = new MembershipService(repo, createFakeStorage(), undefined, publisher)

    repo.createInvitation.mockResolvedValueOnce({ status: 'person_not_linked' })
    await expect(service.createInvitation(ACCOUNT_ID, OWNER_ID, PERSON_ID)).rejects.toMatchObject({
      code: 'PERSON_NOT_LINKED',
      status: 409,
    })

    repo.createInvitation.mockResolvedValueOnce({ status: 'seats_full', used: 4, max: 4 })
    await expect(service.createInvitation(ACCOUNT_ID, OWNER_ID, PERSON_ID)).rejects.toMatchObject({
      code: 'PLAN_LIMIT_REACHED',
      status: 403,
      details: { limit: 'accounts', used: 4, max: 4 },
    })

    repo.createInvitation.mockResolvedValueOnce({
      status: 'created',
      toUserId: MEMBER_ID,
      invitation: {
        id: INV_ID,
        user: {
          userId: MEMBER_ID,
          username: 'diego.ruiz',
          displayName: 'Diego Ruiz',
          avatarPath: null,
        },
        sentAt: '2026-12-16T10:00:00.000Z',
      },
    })
    const created = await service.createInvitation(ACCOUNT_ID, OWNER_ID, PERSON_ID)
    expect(created.id).toBe(INV_ID)
    expect(events).toEqual([
      {
        type: 'family_invitation_received',
        userId: MEMBER_ID,
        actorUserId: OWNER_ID,
        invitationId: INV_ID,
      },
    ])
  })

  it('notifies owner on accept/leave, notifies member on remove, and blocks paid-plan acceptance', async () => {
    const repo = createRepoMock()
    const events: NotificationEvent[] = []
    const publisher: NotificationsPublisher = {
      publish: (event) => {
        events.push(event)
        return Promise.resolve()
      },
    }
    const service = new MembershipService(repo, createFakeStorage(), undefined, publisher)

    repo.acceptInvitation.mockResolvedValueOnce({ status: 'has_paid_plan' })
    await expect(
      service.acceptInvitation(MEMBER_ACCOUNT_ID, MEMBER_ID, INV_ID),
    ).rejects.toBeInstanceOf(AppError)

    repo.acceptInvitation.mockResolvedValueOnce({
      status: 'accepted',
      ownerUserId: OWNER_ID,
      subscriptionId: SUB_ID,
    })
    repo.getMembershipContext.mockResolvedValueOnce({ ...SAMPLE_FAMILY_CTX, role: 'member' })
    await service.acceptInvitation(MEMBER_ACCOUNT_ID, MEMBER_ID, INV_ID)

    repo.removeMember.mockResolvedValueOnce({
      status: 'removed',
      removedUserId: MEMBER_ID,
      subscriptionId: SUB_ID,
    })
    await service.removeMember(ACCOUNT_ID, OWNER_ID, MEMBER_ID)

    repo.leavePlan.mockResolvedValueOnce({
      status: 'left',
      ownerUserId: OWNER_ID,
      subscriptionId: SUB_ID,
    })
    await service.leavePlan(MEMBER_ACCOUNT_ID, MEMBER_ID)

    expect(events).toEqual([
      {
        type: 'family_invitation_accepted',
        userId: OWNER_ID,
        actorUserId: MEMBER_ID,
        subscriptionId: SUB_ID,
      },
      {
        type: 'family_member_removed',
        userId: MEMBER_ID,
        actorUserId: OWNER_ID,
        subscriptionId: SUB_ID,
      },
      {
        type: 'family_member_left',
        userId: OWNER_ID,
        actorUserId: MEMBER_ID,
        subscriptionId: SUB_ID,
      },
    ])
  })
})
