import { z } from 'zod'
import type { components } from '@/lib/api/schema'

export type KnownApiErrorCode = components['schemas']['ErrorResponse']['error']['code']
export type ApiErrorCode = KnownApiErrorCode | 'UNKNOWN'

const KNOWN_API_ERROR_CODES: Record<KnownApiErrorCode, true> = {
  BAD_REQUEST: true,
  VALIDATION_ERROR: true,
  INVALID_JSON: true,
  UNSUPPORTED_ENCODING: true,
  UNAUTHORIZED: true,
  FORBIDDEN: true,
  PLAN_LIMIT_REACHED: true,
  FEATURE_NOT_IN_PLAN: true,
  NOT_FOUND: true,
  ONBOARDING_REQUIRED: true,
  ROUTE_NOT_FOUND: true,
  CONFLICT: true,
  USERNAME_TAKEN: true,
  ALREADY_ONBOARDED: true,
  TAG_ALREADY_EXISTS: true,
  CANNOT_LINK_SELF: true,
  PERSON_ALREADY_LINKED: true,
  USER_ALREADY_IN_PERSONS: true,
  LINK_REQUEST_PENDING: true,
  INCOMING_LINK_REQUEST_EXISTS: true,
  LINK_REQUEST_NOT_PENDING: true,
  LINK_REQUESTS_PAUSED: true,
  LINK_REQUEST_LIMIT_REACHED: true,
  EMAIL_INVITATION_LIMIT_REACHED: true,
  FOLDER_NOT_EMPTY: true,
  INVALID_FOLDER_MOVE: true,
  FOLDER_TOO_DEEP: true,
  INVALID_COVER: true,
  TOO_MANY_FILES: true,
  MEDIA_TYPE_NOT_ALLOWED: true,
  FILE_TOO_LARGE: true,
  MEDIA_NOT_UPLOADED: true,
  PAYLOAD_TOO_LARGE: true,
  EMAIL_DELIVERY_FAILED: true,
  NOT_SUBSCRIPTION_OWNER: true,
  ALREADY_IN_PLAN: true,
  ALREADY_IN_ANOTHER_FAMILY: true,
  PERSON_NOT_LINKED: true,
  FAMILY_INVITATION_PENDING: true,
  FAMILY_INVITATION_NOT_PENDING: true,
  HAS_PAID_PLAN: true,
  CANNOT_REMOVE_OWNER: true,
  BILLING_UNAVAILABLE: true,
  PAYMENT_FAILED: true,
  PUBLIC_LINK_MODE_UNAVAILABLE: true,
  RATE_LIMITED: true,
  PERSON_RELATION_EXISTS: true,
  INTERNAL_ERROR: true,
}

function toApiErrorCode(code: string): ApiErrorCode {
  return Object.prototype.hasOwnProperty.call(KNOWN_API_ERROR_CODES, code)
    ? (code as KnownApiErrorCode)
    : 'UNKNOWN'
}

const fieldIssueSchema = z.object({
  field: z.string(),
  message: z.string(),
})

const errorBodySchema = z.object({
  error: z.object({
    code: z.string(),
    message: z.string(),
    details: z.unknown().optional(),
    requestId: z.string().optional(),
  }),
})

const validationDetailsSchema = z.object({
  fields: z.array(fieldIssueSchema),
})

export type ApiError = {
  code: ApiErrorCode
  invalidFields: string[]
}

export function readApiError(body: unknown): ApiError {
  const parsed = errorBodySchema.safeParse(body)
  if (!parsed.success) {
    return { code: 'UNKNOWN', invalidFields: [] }
  }
  const details = validationDetailsSchema.safeParse(parsed.data.error.details)
  return {
    code: toApiErrorCode(parsed.data.error.code),
    invalidFields: details.success
      ? details.data.fields.map((issue) => issue.field.split('.').at(-1) ?? issue.field)
      : [],
  }
}
