import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { success } from '@/lib/action-result'
import { appCopy } from '@/lib/app-copy'
import { membershipCopy } from '@/features/membership/copy'
import type {
  BillingInvoiceItem,
  MembershipCatalogData,
  MembershipSummaryData,
} from '@/features/membership/types'
import { ToastProvider } from '@/providers/ToastProvider'

const {
  routerMock,
  acceptFamilyInvitationActionMock,
  declineFamilyInvitationActionMock,
  cancelFamilyInvitationActionMock,
  removeFamilyMemberActionMock,
  leaveFamilyPlanActionMock,
  createPortalActionMock,
  createCheckoutActionMock,
} = vi.hoisted(() => ({
  routerMock: {
    push: vi.fn(),
    replace: vi.fn(),
    refresh: vi.fn(),
  },
  acceptFamilyInvitationActionMock: vi.fn(),
  declineFamilyInvitationActionMock: vi.fn(),
  cancelFamilyInvitationActionMock: vi.fn(),
  removeFamilyMemberActionMock: vi.fn(),
  leaveFamilyPlanActionMock: vi.fn(),
  createPortalActionMock: vi.fn(),
  createCheckoutActionMock: vi.fn(),
}))

vi.mock('next/navigation', () => ({
  useRouter: () => routerMock,
}))

vi.mock('@/features/membership/actions', () => ({
  acceptFamilyInvitationAction: acceptFamilyInvitationActionMock,
  declineFamilyInvitationAction: declineFamilyInvitationActionMock,
  cancelFamilyInvitationAction: cancelFamilyInvitationActionMock,
  removeFamilyMemberAction: removeFamilyMemberActionMock,
  leaveFamilyPlanAction: leaveFamilyPlanActionMock,
  listInvitablePersonsAction: vi.fn(),
  createFamilyInvitationAction: vi.fn(),
  createPortalAction: createPortalActionMock,
  createCheckoutAction: createCheckoutActionMock,
  previewAddonAction: vi.fn(),
  applyAddonAction: vi.fn(),
  removeAddonAction: vi.fn(),
  keepAddonAction: vi.fn(),
  refreshMembershipSummaryAction: vi.fn(),
}))

import { MembershipView } from '@/features/membership/components/MembershipView'
import { PlansCompareView } from '@/features/membership/components/PlansCompareView'

const ONE_GB = 1024 * 1024 * 1024

const freeMembership: MembershipSummaryData = {
  role: 'owner',
  plan: {
    key: 'free',
    name: 'Gratis',
    status: 'active',
    interval: null,
    currentPeriodEnd: null,
    cancelAtPeriodEnd: false,
  },
  owner: {
    userId: 'u-1',
    displayName: 'Ana Ruiz',
    avatarUrl: null,
  },
  storage: {
    usedBytes: Math.round(0.35 * ONE_GB),
    planBytes: ONE_GB,
    extraBytes: 0,
    limitBytes: ONE_GB,
    byMember: [
      {
        userId: 'u-1',
        displayName: 'Ana Ruiz',
        avatarUrl: null,
        usedBytes: Math.round(0.35 * ONE_GB),
        isMe: true,
      },
    ],
  },
  seats: { used: 1, pending: 0, max: 1 },
  members: [
    {
      userId: 'u-1',
      displayName: 'Ana Ruiz',
      username: 'ana.ruiz',
      avatarUrl: null,
      role: 'owner',
      joinedAt: '2026-01-10T00:00:00.000Z',
    },
  ],
  invitations: [],
  receivedInvitations: [],
  addons: [],
  canAddStorage: false,
  billingEnabled: true,
  billing: null,
}

const familyOwnerMembership: MembershipSummaryData = {
  role: 'owner',
  plan: {
    key: 'family',
    name: 'Familiar',
    status: 'active',
    interval: 'month',
    currentPeriodEnd: '2027-04-12T00:00:00.000Z',
    cancelAtPeriodEnd: false,
  },
  owner: {
    userId: 'u-1',
    displayName: 'Ana Ruiz',
    avatarUrl: null,
  },
  storage: {
    usedBytes: 24 * ONE_GB,
    planBytes: 100 * ONE_GB,
    extraBytes: 50 * ONE_GB,
    limitBytes: 150 * ONE_GB,
    byMember: [
      {
        userId: 'u-1',
        displayName: 'Ana Ruiz',
        avatarUrl: null,
        usedBytes: 14 * ONE_GB,
        isMe: true,
      },
      {
        userId: 'u-2',
        displayName: 'Diego Martínez',
        avatarUrl: null,
        usedBytes: 10 * ONE_GB,
        isMe: false,
      },
    ],
  },
  seats: { used: 2, pending: 1, max: 4 },
  members: [
    {
      userId: 'u-1',
      displayName: 'Ana Ruiz',
      username: 'ana.ruiz',
      avatarUrl: null,
      role: 'owner',
      joinedAt: '2026-01-10T00:00:00.000Z',
    },
    {
      userId: 'u-2',
      displayName: 'Diego Martínez',
      username: 'diego.mtz',
      avatarUrl: null,
      role: 'member',
      joinedAt: '2026-02-15T00:00:00.000Z',
    },
  ],
  invitations: [
    {
      id: 'inv-sent-1',
      user: {
        userId: 'u-3',
        displayName: 'Sofía Ruiz',
        username: 'sofia.ruiz',
        avatarUrl: null,
      },
      sentAt: '2026-04-01T00:00:00.000Z',
    },
  ],
  receivedInvitations: [],
  addons: [
    {
      id: 'sub-addon-1',
      addonKey: 'storage_50gb',
      name: '+50 GB',
      bytes: 50 * ONE_GB,
      quantity: 1,
      since: '2026-03-01T00:00:00.000Z',
      cancelAtPeriodEnd: false,
    },
  ],
  canAddStorage: true,
  billingEnabled: true,
  billing: {
    amountCents: 13800,
    currency: 'mxn',
    nextChargeAt: '2027-04-12T00:00:00.000Z',
    lines: [
      { label: 'Familiar', amountCents: 9900 },
      { label: '+50 GB', amountCents: 3900 },
    ],
    paymentMethod: {
      brand: 'visa',
      last4: '4242',
      expMonth: 8,
      expYear: 2028,
    },
  },
}

const sampleInvoices: BillingInvoiceItem[] = [
  {
    id: 'in_1',
    createdAt: '2026-04-01T00:00:00.000Z',
    description: 'Plan Familiar',
    amountCents: 9900,
    currency: 'mxn',
    status: 'paid',
    hostedInvoiceUrl: 'https://invoice.stripe.com/1',
    pdfUrl: 'https://invoice.stripe.com/1.pdf',
  },
]

const monthlyOnlyCatalog: MembershipCatalogData = {
  plans: [
    {
      id: 'plan-free',
      key: 'free',
      name: 'Gratis',
      limits: { storage_bytes: ONE_GB, accounts: 1 },
      features: [],
      prices: [],
    },
    {
      id: 'plan-personal',
      key: 'personal',
      name: 'Personal',
      limits: { storage_bytes: 20 * ONE_GB, accounts: 1 },
      features: ['storage_addons'],
      prices: [{ id: 'pr-1', interval: 'month', amountCents: 4900, currency: 'mxn' }],
    },
  ],
  addons: [],
}

beforeEach(() => {
  routerMock.push.mockReset()
  routerMock.replace.mockReset()
  routerMock.refresh.mockReset()
  acceptFamilyInvitationActionMock.mockReset()
  declineFamilyInvitationActionMock.mockReset()
  cancelFamilyInvitationActionMock.mockReset()
  removeFamilyMemberActionMock.mockReset()
  leaveFamilyPlanActionMock.mockReset()
  createPortalActionMock.mockReset()
  createCheckoutActionMock.mockReset()
})

function renderMembership(
  data: MembershipSummaryData,
  invoices: readonly BillingInvoiceItem[] = [],
) {
  return render(
    <ToastProvider dismissLabel={appCopy.toastDismiss} regionLabel={appCopy.toastRegion}>
      <MembershipView initialMembership={data} invoices={invoices} />
    </ToastProvider>,
  )
}

describe('MembershipView', () => {
  it('renders Free plan view with upsell card and without Family card', () => {
    renderMembership(freeMembership)

    expect(screen.getByRole('heading', { name: 'Gratis' })).toBeInTheDocument()
    expect(screen.getByText(membershipCopy.addons.freeUpsellTitle)).toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: membershipCopy.family.title })).toBeNull()
  })

  it('renders Family owner view with Stripe billing, invoices, shared storage, and cancel invite flow', async () => {
    const user = userEvent.setup()
    cancelFamilyInvitationActionMock.mockResolvedValue(success(null))

    renderMembership(familyOwnerMembership, sampleInvoices)

    expect(screen.getByRole('heading', { name: 'Familiar' })).toBeInTheDocument()
    expect(screen.getByText('150 GB')).toBeInTheDocument()
    expect(screen.getByText(/Visa •••• 4242/)).toBeInTheDocument()
    expect(screen.getByText('Plan Familiar')).toBeInTheDocument()
    expect(screen.getByText('Sofía Ruiz')).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: membershipCopy.family.cancelInviteButton }))

    expect(cancelFamilyInvitationActionMock).toHaveBeenCalledWith('inv-sent-1')
    expect(routerMock.refresh).toHaveBeenCalled()
  })

  it('renders received invitation banner and supports accepting when unblocked', async () => {
    const user = userEvent.setup()
    acceptFamilyInvitationActionMock.mockResolvedValue(success(familyOwnerMembership))

    renderMembership({
      ...freeMembership,
      receivedInvitations: [
        {
          id: 'inv-recv-1',
          planName: 'Familiar',
          from: {
            userId: 'u-9',
            displayName: 'Diego Martínez',
            avatarUrl: null,
          },
          blockedReason: 'none',
          sentAt: '2026-04-01T00:00:00.000Z',
        },
      ],
    })

    expect(
      screen.getByText(membershipCopy.receivedInvitation.title('Diego Martínez', 'Familiar')),
    ).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: membershipCopy.receivedInvitation.accept }))

    expect(acceptFamilyInvitationActionMock).toHaveBeenCalledWith('inv-recv-1')
    expect(routerMock.refresh).toHaveBeenCalled()
  })

  it('shows blocked notice and hides Accept when user already has a paid plan', () => {
    renderMembership({
      ...familyOwnerMembership,
      receivedInvitations: [
        {
          id: 'inv-recv-2',
          planName: 'Familiar',
          from: {
            userId: 'u-9',
            displayName: 'Diego Martínez',
            avatarUrl: null,
          },
          blockedReason: 'paid_plan',
          sentAt: '2026-04-01T00:00:00.000Z',
        },
      ],
    })

    expect(screen.getByText(membershipCopy.receivedInvitation.blockedPaidTitle)).toBeInTheDocument()
    expect(
      screen.queryByRole('button', { name: membershipCopy.receivedInvitation.accept }),
    ).toBeNull()
    expect(
      screen.getByRole('button', { name: membershipCopy.receivedInvitation.decline }),
    ).toBeInTheDocument()
  })
})

describe('PlansCompareView', () => {
  it('hides the billing interval toggle when only monthly prices are active in catalog', () => {
    render(
      <ToastProvider dismissLabel={appCopy.toastDismiss} regionLabel={appCopy.toastRegion}>
        <PlansCompareView membership={freeMembership} catalog={monthlyOnlyCatalog} />
      </ToastProvider>,
    )

    expect(
      screen.queryByRole('radiogroup', { name: membershipCopy.plans.intervalLabel }),
    ).toBeNull()
    expect(screen.getByRole('button', { name: /Elegir Personal/ })).toBeEnabled()
  })
})
