import { defineRoute, type RouteDefinition } from '../../shared/http/contract/define-route'
import type { BillingController } from './billing.controller'
import {
  addonPreviewResponseSchema,
  applyAddonBodySchema,
  applyAddonResponseSchema,
  createCheckoutBodySchema,
  createPortalBodySchema,
  invoicesPageResponseSchema,
  listInvoicesQuerySchema,
  previewAddonBodySchema,
  redirectUrlResponseSchema,
  subscriptionAddonParamsSchema,
} from './billing.schemas'

export function createBillingRoutes(controller: BillingController): readonly RouteDefinition[] {
  return [
    defineRoute({
      method: 'post',
      path: '/billing/checkout',
      summary: 'Create a Stripe Checkout session to upgrade from Free to a paid plan',
      tags: ['billing'],
      auth: true,
      account: true,
      request: { body: createCheckoutBodySchema },
      response: {
        status: 201,
        description: 'Checkout session URL.',
        schema: redirectUrlResponseSchema,
      },
      errors: ['NOT_SUBSCRIPTION_OWNER', 'HAS_PAID_PLAN', 'NOT_FOUND', 'BILLING_UNAVAILABLE'],
      handler: ({ accountId, auth, body }) =>
        controller.createCheckout(accountId, auth.email, body),
    }),
    defineRoute({
      method: 'post',
      path: '/billing/portal',
      summary: 'Create a Stripe Customer Portal session',
      tags: ['billing'],
      auth: true,
      account: true,
      request: { body: createPortalBodySchema },
      response: {
        status: 201,
        description: 'Portal session URL.',
        schema: redirectUrlResponseSchema,
      },
      errors: ['NOT_SUBSCRIPTION_OWNER', 'NOT_FOUND', 'BILLING_UNAVAILABLE'],
      handler: ({ accountId, body }) =>
        controller.createPortal(accountId, body.flow !== undefined ? { flow: body.flow } : {}),
    }),
    defineRoute({
      method: 'get',
      path: '/billing/invoices',
      summary: 'List recent Stripe invoices for the active subscription owner',
      tags: ['billing'],
      auth: true,
      account: true,
      request: { query: listInvoicesQuerySchema },
      response: {
        status: 200,
        description: 'Paginated invoices from Stripe.',
        schema: invoicesPageResponseSchema,
      },
      errors: ['NOT_SUBSCRIPTION_OWNER', 'NOT_FOUND', 'BILLING_UNAVAILABLE'],
      handler: ({ accountId, query }) =>
        controller.listInvoices(accountId, {
          limit: query.limit,
          ...(query.cursor !== undefined ? { cursor: query.cursor } : {}),
        }),
    }),
    defineRoute({
      method: 'post',
      path: '/membership/addons/preview',
      summary: 'Preview prorated cost of adding extra storage to a paid plan',
      tags: ['billing'],
      auth: true,
      account: true,
      request: { body: previewAddonBodySchema },
      response: {
        status: 200,
        description: 'Prorated amount due today and next billing total.',
        schema: addonPreviewResponseSchema,
      },
      errors: ['NOT_SUBSCRIPTION_OWNER', 'FEATURE_NOT_IN_PLAN', 'NOT_FOUND', 'BILLING_UNAVAILABLE'],
      handler: ({ accountId, body }) => controller.previewAddon(accountId, body),
    }),
    defineRoute({
      method: 'post',
      path: '/membership/addons',
      summary: 'Add or increment an extra storage block on a paid subscription',
      tags: ['billing'],
      auth: true,
      account: true,
      request: { body: applyAddonBodySchema },
      response: {
        status: 200,
        description: 'Payment result (added or requires 3D Secure action).',
        schema: applyAddonResponseSchema,
      },
      errors: [
        'NOT_SUBSCRIPTION_OWNER',
        'FEATURE_NOT_IN_PLAN',
        'NOT_FOUND',
        'PAYMENT_FAILED',
        'BILLING_UNAVAILABLE',
      ],
      handler: ({ accountId, body }) => controller.applyAddon(accountId, body),
    }),
    defineRoute({
      method: 'delete',
      path: '/membership/addons/:subscriptionAddonId',
      summary: 'Schedule removal of a storage add-on at the end of the billing period',
      tags: ['billing'],
      auth: true,
      account: true,
      request: { params: subscriptionAddonParamsSchema },
      response: {
        status: 204,
        description: 'Removal scheduled for end of current period.',
      },
      errors: ['NOT_SUBSCRIPTION_OWNER', 'NOT_FOUND', 'BILLING_UNAVAILABLE'],
      handler: ({ accountId, params }) =>
        controller.scheduleAddonRemoval(accountId, params.subscriptionAddonId),
    }),
    defineRoute({
      method: 'post',
      path: '/membership/addons/:subscriptionAddonId/keep',
      summary: 'Cancel a scheduled removal of a storage add-on before the period ends',
      tags: ['billing'],
      auth: true,
      account: true,
      request: { params: subscriptionAddonParamsSchema },
      response: {
        status: 204,
        description: 'Add-on will continue renewing with the subscription.',
      },
      errors: ['NOT_SUBSCRIPTION_OWNER', 'NOT_FOUND', 'BILLING_UNAVAILABLE'],
      handler: ({ accountId, params }) =>
        controller.keepAddon(accountId, params.subscriptionAddonId),
    }),
  ]
}
