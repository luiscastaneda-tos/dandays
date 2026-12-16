import { z } from 'zod'

export const invitationParamsSchema = z.object({
  invitationId: z.uuid(),
})

export const memberParamsSchema = z.object({
  userId: z.uuid(),
})

export const createInvitationBodySchema = z.object({
  personId: z.uuid(),
})

const userSummarySchema = z.object({
  userId: z.uuid(),
  displayName: z.string().meta({ example: 'Ana Ruiz' }),
  avatarUrl: z.url().nullable(),
})

const memberUsageSchema = z.object({
  userId: z.uuid(),
  displayName: z.string(),
  avatarUrl: z.url().nullable(),
  usedBytes: z.number().int().nonnegative(),
  isMe: z.boolean(),
})

const memberItemSchema = z.object({
  userId: z.uuid(),
  username: z.string(),
  displayName: z.string(),
  avatarUrl: z.url().nullable(),
  role: z.enum(['owner', 'member']),
  joinedAt: z.iso.datetime(),
})

export const sentInvitationSchema = z.object({
  id: z.uuid(),
  user: z.object({
    userId: z.uuid(),
    username: z.string(),
    displayName: z.string(),
    avatarUrl: z.url().nullable(),
  }),
  sentAt: z.iso.datetime(),
})

const receivedInvitationSchema = z.object({
  id: z.uuid(),
  from: userSummarySchema,
  planName: z.string().meta({ example: 'Familiar' }),
  sentAt: z.iso.datetime(),
  blockedReason: z.enum(['none', 'paid_plan', 'other_family_plan']),
})

const addonItemSchema = z.object({
  id: z.uuid(),
  addonKey: z.string(),
  name: z.string(),
  bytes: z.number().int().nonnegative(),
  quantity: z.number().int().positive(),
  cancelAtPeriodEnd: z.boolean(),
  since: z.iso.datetime(),
})

const billingSummarySchema = z.object({
  amountCents: z.number().int().nonnegative(),
  currency: z.string(),
  nextChargeAt: z.iso.datetime().nullable(),
  lines: z.array(
    z.object({
      label: z.string(),
      amountCents: z.number().int().nonnegative(),
    }),
  ),
  paymentMethod: z
    .object({
      brand: z.string(),
      last4: z.string(),
      expMonth: z.number().int().min(1).max(12),
      expYear: z.number().int().min(2000),
    })
    .nullable(),
})

export const membershipSummarySchema = z
  .object({
    role: z.enum(['owner', 'member']),
    plan: z.object({
      key: z.string(),
      name: z.string(),
      status: z.enum(['active', 'past_due', 'canceled']),
      interval: z.enum(['month', 'year']).nullable(),
      currentPeriodEnd: z.iso.datetime().nullable(),
      cancelAtPeriodEnd: z.boolean(),
    }),
    owner: userSummarySchema,
    storage: z.object({
      usedBytes: z.number().int().nonnegative(),
      limitBytes: z.number().int().nonnegative(),
      planBytes: z.number().int().nonnegative(),
      extraBytes: z.number().int().nonnegative(),
      byMember: z.array(memberUsageSchema),
    }),
    seats: z.object({
      used: z.number().int().nonnegative(),
      pending: z.number().int().nonnegative(),
      max: z.number().int().positive(),
    }),
    members: z.array(memberItemSchema),
    invitations: z.array(sentInvitationSchema),
    receivedInvitations: z.array(receivedInvitationSchema),
    addons: z.array(addonItemSchema),
    canAddStorage: z.boolean(),
    billingEnabled: z.boolean(),
    billing: billingSummarySchema.nullable(),
  })
  .meta({ description: 'Current membership, storage usage, family members and invitations.' })

const catalogPriceSchema = z.object({
  id: z.uuid(),
  interval: z.enum(['month', 'year']),
  amountCents: z.number().int().nonnegative(),
  currency: z.string(),
})

export const membershipCatalogSchema = z
  .object({
    plans: z.array(
      z.object({
        id: z.uuid(),
        key: z.string(),
        name: z.string(),
        limits: z.object({
          storage_bytes: z.number().int().nonnegative().optional(),
          accounts: z.number().int().nonnegative().optional(),
        }),
        features: z.array(z.enum(['storage_addons'])),
        prices: z.array(catalogPriceSchema),
      }),
    ),
    addons: z.array(
      z.object({
        id: z.uuid(),
        key: z.string(),
        name: z.string(),
        limitKey: z.enum(['storage_bytes', 'accounts']),
        value: z.number().int().positive(),
        prices: z.array(catalogPriceSchema),
      }),
    ),
  })
  .meta({ description: 'Available plans and storage add-ons catalog.' })

export const invitablePersonsSchema = z
  .object({
    items: z.array(
      z.object({
        personId: z.uuid(),
        userId: z.uuid(),
        username: z.string(),
        displayName: z.string(),
        relationship: z.string().nullable(),
        avatarUrl: z.url().nullable(),
        status: z.enum(['available', 'in_plan', 'invited']),
      }),
    ),
  })
  .meta({ description: 'Linked persons eligible to invite to the family plan.' })
