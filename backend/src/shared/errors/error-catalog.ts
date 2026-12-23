import type { LimitKey } from '../entitlements/entitlement-keys'
import { formatBytes } from '../format/bytes'

export type ErrorStatus = 400 | 401 | 402 | 403 | 404 | 409 | 413 | 422 | 429 | 500 | 502 | 503

export interface ErrorDefinition<Params> {
  readonly status: ErrorStatus
  readonly message: (params: Params) => string
  readonly details?: (params: Params) => unknown
}

function defineError<Params = undefined>(
  definition: ErrorDefinition<Params>,
): ErrorDefinition<Params> {
  return definition
}

export interface FieldError {
  readonly field: string
  readonly message: string
}

export type UnauthorizedReason = 'missing_token' | 'malformed_header' | 'expired' | 'invalid'

const UNAUTHORIZED_MESSAGES: Readonly<Record<UnauthorizedReason, string>> = {
  missing_token:
    'You are not signed in. Sign in and send the access token in the Authorization header as "Bearer <token>".',
  malformed_header:
    'The Authorization header is malformed. Send it as "Bearer <token>" using the access token from your session.',
  expired: 'Your session expired. Sign in again to continue.',
  invalid: 'Your session is not valid. Sign in again to continue.',
}

const PLAN_LIMIT_MESSAGES: Readonly<Record<LimitKey, (max: number) => string>> = {
  storage_bytes: (max) =>
    `You used the ${formatBytes(max)} of storage in your plan. Upgrade your plan or delete files to continue.`,
  accounts: (max) =>
    `Your plan covers up to ${String(max)} ${max === 1 ? 'account' : 'accounts'}. Upgrade your plan or remove an account to continue.`,
}

export const ERROR_CATALOG = {
  BAD_REQUEST: defineError({
    status: 400,
    message: () => 'The request is not valid. Check the data you sent and try again.',
  }),
  VALIDATION_ERROR: defineError({
    status: 400,
    message: () => 'Some fields are not valid. Fix the listed fields and try again.',
    details: (params: { fields: readonly FieldError[] }) => params,
  }),
  INVALID_JSON: defineError({
    status: 400,
    message: () => 'The request body is not valid JSON. Check its format and try again.',
  }),
  UNSUPPORTED_ENCODING: defineError({
    status: 400,
    message: () => 'The request body encoding is not supported. Send it as UTF-8 JSON.',
  }),
  UNAUTHORIZED: defineError({
    status: 401,
    message: (params: { reason: UnauthorizedReason }) => UNAUTHORIZED_MESSAGES[params.reason],
  }),
  FORBIDDEN: defineError({
    status: 403,
    message: () => 'You do not have permission to do this. Ask the owner for access.',
  }),
  PLAN_LIMIT_REACHED: defineError({
    status: 403,
    message: (params: { limit: LimitKey; used: number; max: number }) =>
      PLAN_LIMIT_MESSAGES[params.limit](params.max),
    details: (params) => params,
  }),
  FEATURE_NOT_IN_PLAN: defineError({
    status: 403,
    message: () => 'Your plan does not include this feature. Upgrade your plan to use it.',
    details: (params: { feature: string }) => params,
  }),
  NOT_FOUND: defineError({
    status: 404,
    message: (params: { resource: string }) =>
      `The ${params.resource} was not found. It may have been deleted; check the link or refresh the page.`,
  }),
  ONBOARDING_REQUIRED: defineError({
    status: 404,
    message: () =>
      'Your profile is not set up yet. Choose a username and a display name to finish creating your account.',
  }),
  ROUTE_NOT_FOUND: defineError({
    status: 404,
    message: (params: { method: string; path: string }) =>
      `The route ${params.method} ${params.path} does not exist. Check the URL and the API version (/api/v1).`,
  }),
  CONFLICT: defineError({
    status: 409,
    message: () => 'This change conflicts with the current data. Refresh the page and try again.',
  }),
  USERNAME_TAKEN: defineError({
    status: 409,
    message: (params: { username: string }) =>
      `The username "${params.username}" is already taken. Choose a different one.`,
    details: (): { fields: readonly FieldError[] } => ({
      fields: [{ field: 'body.username', message: 'This username is already taken.' }],
    }),
  }),
  ALREADY_ONBOARDED: defineError({
    status: 409,
    message: () => 'Your profile is already set up. Reload the page to continue.',
  }),
  TAG_ALREADY_EXISTS: defineError({
    status: 409,
    message: (params: { name: string }) =>
      `You already have a tag named "${params.name}". Choose a different name.`,
    details: (): { fields: readonly FieldError[] } => ({
      fields: [{ field: 'body.name', message: 'This tag already exists.' }],
    }),
  }),
  CANNOT_LINK_SELF: defineError({
    status: 400,
    message: () => 'You cannot send a link request to your own account.',
  }),
  PERSON_ALREADY_LINKED: defineError({
    status: 409,
    message: () => 'This person is already linked to a Dandays account.',
  }),
  USER_ALREADY_IN_PERSONS: defineError({
    status: 409,
    message: () => 'Another person in your list is already linked to this user.',
  }),
  LINK_REQUEST_PENDING: defineError({
    status: 409,
    message: () => 'There is already a pending link request for this person or user.',
  }),
  INCOMING_LINK_REQUEST_EXISTS: defineError({
    status: 409,
    message: () => 'This user has already sent you a link request. Review it to accept or decline.',
    details: (params: { linkRequestId: string }) => params,
  }),
  LINK_REQUEST_NOT_PENDING: defineError({
    status: 409,
    message: () => 'This link request is no longer pending.',
  }),
  LINK_REQUESTS_PAUSED: defineError({
    status: 403,
    message: () => 'This user is not accepting link requests right now.',
  }),
  LINK_REQUEST_LIMIT_REACHED: defineError({
    status: 429,
    message: () => 'You reached the daily limit of link requests to this user. Try again tomorrow.',
  }),
  EMAIL_INVITATION_LIMIT_REACHED: defineError({
    status: 429,
    message: () => 'You reached the daily limit for email invitations. Try again tomorrow.',
  }),
  FOLDER_NOT_EMPTY: defineError({
    status: 409,
    message: () => 'This folder is not empty. Move or delete its subfolders and memories first.',
    details: (params: { folderCount: number; memoryCount: number }) => params,
  }),
  INVALID_FOLDER_MOVE: defineError({
    status: 400,
    message: () => 'You cannot move a folder into itself or into one of its subfolders.',
  }),
  FOLDER_TOO_DEEP: defineError({
    status: 400,
    message: () => 'Folders can be nested at most 10 levels deep.',
  }),
  INVALID_COVER: defineError({
    status: 400,
    message: () =>
      'The selected file cannot be used as a cover. Choose an uploaded photo from this item.',
  }),
  TOO_MANY_FILES: defineError({
    status: 400,
    message: (params: { max: number }) =>
      `You can upload at most ${String(params.max)} files in a single batch.`,
    details: (params: { max: number }) => params,
  }),
  MEDIA_TYPE_NOT_ALLOWED: defineError({
    status: 400,
    message: (params: { index: number; contentType: string }) =>
      `The file type "${params.contentType}" is not supported.`,
    details: (params: { index: number; contentType: string }) => params,
  }),
  FILE_TOO_LARGE: defineError({
    status: 413,
    message: (params: { index: number; maxBytes: number }) =>
      `This file exceeds the maximum allowed size of ${formatBytes(params.maxBytes)}.`,
    details: (params: { index: number; maxBytes: number }) => params,
  }),
  MEDIA_NOT_UPLOADED: defineError({
    status: 409,
    message: () => 'The file has not finished uploading to storage yet. Retry the upload.',
  }),
  PAYLOAD_TOO_LARGE: defineError({
    status: 413,
    message: () => 'The request body is too large. Send less data and try again.',
  }),
  EMAIL_DELIVERY_FAILED: defineError({
    status: 502,
    message: () => 'We could not send the invitation email right now. Try again in a moment.',
  }),
  NOT_SUBSCRIPTION_OWNER: defineError({
    status: 403,
    message: () => 'Only the person who manages this plan can do this.',
  }),
  ALREADY_IN_PLAN: defineError({
    status: 409,
    message: () => 'This person is already in your plan.',
  }),
  ALREADY_IN_ANOTHER_FAMILY: defineError({
    status: 409,
    message: () => 'Leave your current family plan before joining another one.',
  }),
  PERSON_NOT_LINKED: defineError({
    status: 409,
    message: () => 'This person does not have a Dandays account linked to you yet.',
  }),
  FAMILY_INVITATION_PENDING: defineError({
    status: 409,
    message: () => 'This person already has a pending invitation to your plan.',
  }),
  FAMILY_INVITATION_NOT_PENDING: defineError({
    status: 409,
    message: () => 'This invitation is no longer available.',
  }),
  HAS_PAID_PLAN: defineError({
    status: 409,
    message: () => 'Cancel your current paid plan before joining another one.',
  }),
  CANNOT_REMOVE_OWNER: defineError({
    status: 409,
    message: () => 'The person who manages the plan cannot be removed from it.',
  }),
  BILLING_UNAVAILABLE: defineError({
    status: 503,
    message: () => 'Payments are not available right now. Try again later.',
  }),
  PAYMENT_FAILED: defineError({
    status: 402,
    message: () => 'Your card was declined. Nothing was charged.',
  }),
  PUBLIC_LINK_MODE_UNAVAILABLE: defineError({
    status: 422,
    message: () => 'This public link mode is not available yet.',
  }),
  RATE_LIMITED: defineError({
    status: 429,
    message: () => 'Too many requests. Wait a moment and try again.',
  }),
  PERSON_RELATION_EXISTS: defineError({
    status: 409,
    message: () => 'A relation between these two people already exists.',
    details: (params: { relationId: string }) => params,
  }),
  INTERNAL_ERROR: defineError({
    status: 500,
    message: () =>
      'Something went wrong on our side. Try again in a moment; if it keeps happening, contact support with the request id.',
  }),
} as const

export type ErrorCode = keyof typeof ERROR_CATALOG

export const ERROR_CODES = Object.keys(ERROR_CATALOG) as readonly ErrorCode[]

export type ErrorParams<Code extends ErrorCode> =
  (typeof ERROR_CATALOG)[Code] extends ErrorDefinition<infer Params> ? Params : never

export type ErrorArgs<Code extends ErrorCode> =
  undefined extends ErrorParams<Code> ? [] : [params: ErrorParams<Code>]
