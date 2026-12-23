import cors from 'cors'
import express from 'express'
import { env } from './config/env'
import { AVATARS_BUCKET, MEMORIES_BUCKET } from './config/storage'
import { PrismaAccessResolver } from './infra/prisma-access-resolver'
import { PrismaAccountResolver } from './infra/prisma-account-resolver'
import { PrismaEntitlementsProvider } from './infra/prisma-entitlements-provider'
import { PrismaViewerIdentityResolver } from './infra/prisma-viewer-identity-resolver'
import { getPrisma } from './infra/prisma'
import { ResendEmailSender } from './infra/resend-email-sender'
import { StripePaymentGateway } from './infra/stripe-payment-gateway'
import { getSupabaseClient, SupabaseFileStorage } from './infra/supabase-file-storage'
import { createAccessModule } from './modules/access/access.module'
import { createBillingModule } from './modules/billing/billing.module'
import { createCommentsModule } from './modules/comments/comments.module'
import { createEmailInvitationsModule } from './modules/email-invitations/email-invitations.module'
import { createFoldersModule } from './modules/folders/folders.module'
import { createHealthModule } from './modules/health/health.module'
import { createLinkRequestsModule } from './modules/link-requests/link-requests.module'
import { createMeModule } from './modules/me/me.module'
import { createMediaModule } from './modules/media/media.module'
import { createMembershipModule } from './modules/membership/membership.module'
import { createMemoriesModule } from './modules/memories/memories.module'
import { createNotificationsModule } from './modules/notifications/notifications.module'
import { createPersonRelationsModule } from './modules/person-relations/person-relations.module'
import { createPersonsModule } from './modules/persons/persons.module'
import { createPublicLinksModule } from './modules/public-links/public-links.module'
import { createReactionsModule } from './modules/reactions/reactions.module'
import { createSearchModule } from './modules/search/search.module'
import { createSharedModule } from './modules/shared/shared.module'
import { createTagsModule } from './modules/tags/tags.module'
import { createUsersModule } from './modules/users/users.module'
import { createRequireAccount } from './shared/auth/account-context'
import { UNCONFIGURED_PAYMENT_GATEWAY, type PaymentGateway } from './shared/billing/payment-gateway'
import { createEmailHasher } from './shared/crypto/email-hash'
import { PlanEntitlements } from './shared/entitlements/plan-entitlements'
import { errorHandler, notFoundHandler } from './shared/errors/error-handler'
import { createApiDocsRouter } from './shared/http/contract/api-docs'
import { createApiRouter } from './shared/http/contract/api-router'
import type { RouteDefinition } from './shared/http/contract/define-route'
import { buildOpenApiDocument } from './shared/http/contract/openapi-document'
import { REQUEST_ID_HEADER, requestId } from './shared/http/request-id'

const API_BASE_PATH = '/api/v1'

const prisma = getPrisma()
const accounts = new PrismaAccountResolver(prisma)
const requireAccount = createRequireAccount(accounts)
const accessResolver = new PrismaAccessResolver(prisma)
const identityResolver = new PrismaViewerIdentityResolver(prisma)
const plan = new PlanEntitlements(new PrismaEntitlementsProvider(prisma))
const supabaseClient = getSupabaseClient()
const avatars = new SupabaseFileStorage(supabaseClient, AVATARS_BUCKET)
const memoriesStorage = new SupabaseFileStorage(supabaseClient, MEMORIES_BUCKET)
const emailHasher = createEmailHasher(env.EMAIL_HASH_SECRET)
const emailSender = new ResendEmailSender(env.RESEND_API_KEY, env.EMAIL_FROM)
const appUrl = env.APP_URL ?? env.CORS_ORIGINS[0] ?? 'http://localhost:3000'
const paymentGateway: PaymentGateway =
  env.STRIPE_SECRET_KEY !== undefined
    ? new StripePaymentGateway(env.STRIPE_SECRET_KEY, env.STRIPE_WEBHOOK_SECRET)
    : UNCONFIGURED_PAYMENT_GATEWAY

const health = createHealthModule()
const me = createMeModule({ prisma, avatars, plan, emailHasher })
const tags = createTagsModule({ prisma })
const persons = createPersonsModule({ prisma, avatars })
const personRelations = createPersonRelationsModule({ prisma, avatars })
const users = createUsersModule({ prisma, avatars })
const notifications = createNotificationsModule({
  prisma,
  avatars,
  accessResolver,
  identityResolver,
})
const linkRequests = createLinkRequestsModule({ prisma, avatars })
const emailInvitations = createEmailInvitationsModule({
  prisma,
  emailHasher,
  emailSender,
  appUrl,
  avatars,
})
const folders = createFoldersModule({
  prisma,
  accessResolver,
  memoriesStorage,
  avatarsStorage: avatars,
  identityResolver,
})
const memories = createMemoriesModule({
  prisma,
  accessResolver,
  memoriesStorage,
  avatarsStorage: avatars,
  identityResolver,
  notifications: notifications.publisher,
})
const media = createMediaModule({
  prisma,
  accessResolver,
  plan,
  memoriesStorage,
  avatarsStorage: avatars,
  identityResolver,
  notifications: notifications.publisher,
})
const comments = createCommentsModule({
  prisma,
  accessResolver,
  avatarsStorage: avatars,
  memoriesStorage,
  identityResolver,
  notifications: notifications.publisher,
})
const reactions = createReactionsModule({
  prisma,
  accessResolver,
  avatarsStorage: avatars,
  identityResolver,
  notifications: notifications.publisher,
})
const access = createAccessModule({
  prisma,
  accessResolver,
  avatarsStorage: avatars,
  notifications: notifications.publisher,
  appUrl,
})
const shared = createSharedModule({
  prisma,
  memoriesStorage,
  avatarsStorage: avatars,
  identityResolver,
})
const search = createSearchModule({
  prisma,
  memoriesStorage,
  avatarsStorage: avatars,
  identityResolver,
})
const membership = createMembershipModule({
  prisma,
  avatarsStorage: avatars,
  identityResolver,
  notifications: notifications.publisher,
  gateway: paymentGateway,
})
const billing = createBillingModule({
  prisma,
  gateway: paymentGateway,
  appUrl,
  notifications: notifications.publisher,
})
const publicLinks = createPublicLinksModule({
  prisma,
  accessResolver,
  memoriesStorage,
  appUrl,
  mediaUrlTtlSeconds: env.PUBLIC_MEDIA_READ_URL_TTL_SECONDS,
})

const apiRoutes: readonly RouteDefinition[] = [
  ...health.routes,
  ...me.routes,
  ...tags.routes,
  ...persons.routes,
  ...personRelations.routes,
  ...linkRequests.routes,
  ...users.routes,
  ...notifications.routes,
  ...emailInvitations.routes,
  ...folders.routes,
  ...memories.routes,
  ...media.routes,
  ...comments.routes,
  ...reactions.routes,
  ...access.routes,
  ...shared.routes,
  ...search.routes,
  ...membership.routes,
  ...billing.routes,
  ...publicLinks.routes,
]

export const openApiDocument = buildOpenApiDocument(apiRoutes, API_BASE_PATH)

const apiDocsEnabled = env.NODE_ENV !== 'production'

const app = express()

app.disable('x-powered-by')
app.use(requestId)
app.post(
  `${API_BASE_PATH}/billing/webhook`,
  express.raw({ type: 'application/json' }),
  (req, res, next) => {
    const rawBody = Buffer.isBuffer(req.body) ? req.body : Buffer.from('')
    void billing.service
      .handleWebhook(rawBody, req.header('stripe-signature'))
      .then(() => {
        res.status(200).json({ received: true })
      })
      .catch(next)
  },
)
app.use(cors({ origin: env.CORS_ORIGINS, exposedHeaders: [REQUEST_ID_HEADER] }))
app.use(express.json())

app.use(API_BASE_PATH, createApiRouter(apiRoutes, { requireAccount }))
if (apiDocsEnabled) {
  app.use(API_BASE_PATH, createApiDocsRouter(openApiDocument, API_BASE_PATH))
}
app.use(notFoundHandler)
app.use(errorHandler)

export default app
