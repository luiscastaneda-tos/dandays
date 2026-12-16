import { z } from 'zod'

export const createCheckoutBodySchema = z.object({
  planKey: z.enum(['personal', 'family']),
  interval: z.enum(['month', 'year']),
})

export const createPortalBodySchema = z.object({
  flow: z.enum(['payment_method', 'update_plan', 'cancel']).optional(),
})

export const redirectUrlResponseSchema = z.object({
  url: z.url(),
})

export const listInvoicesQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(20).default(10),
  cursor: z.string().trim().min(1).optional(),
})

export const billingInvoiceSchema = z.object({
  id: z.string(),
  createdAt: z.iso.datetime(),
  description: z.string(),
  amountCents: z.number().int().nonnegative(),
  currency: z.string(),
  status: z.enum(['paid', 'open', 'failed']),
  hostedInvoiceUrl: z.url().nullable(),
  pdfUrl: z.url().nullable(),
})

export const invoicesPageResponseSchema = z.object({
  items: z.array(billingInvoiceSchema),
  nextCursor: z.string().nullable(),
})

export const previewAddonBodySchema = z.object({
  addonId: z.uuid(),
  quantity: z.number().int().min(1).max(10).default(1),
})

export const billingLineItemSchema = z.object({
  label: z.string(),
  amountCents: z.number().int().nonnegative(),
})

export const addonPreviewResponseSchema = z.object({
  prorationDate: z.number().int().positive(),
  dueTodayCents: z.number().int().nonnegative(),
  nextChargeAt: z.iso.datetime().nullable(),
  nextTotalCents: z.number().int().nonnegative(),
  currency: z.string(),
  lines: z.array(billingLineItemSchema),
})

export const applyAddonBodySchema = z.object({
  addonId: z.uuid(),
  quantity: z.number().int().min(1).max(10).default(1),
  previewProrationDate: z.number().int().positive(),
})

export const applyAddonResponseSchema = z.discriminatedUnion('status', [
  z.object({ status: z.literal('added') }),
  z.object({ status: z.literal('requires_action'), url: z.url() }),
])

export const subscriptionAddonParamsSchema = z.object({
  subscriptionAddonId: z.uuid(),
})
