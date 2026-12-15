import { z } from 'zod'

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
  code: string
  invalidFields: string[]
}

export function readApiError(body: unknown): ApiError {
  const parsed = errorBodySchema.safeParse(body)
  if (!parsed.success) {
    return { code: 'UNKNOWN', invalidFields: [] }
  }
  const details = validationDetailsSchema.safeParse(parsed.data.error.details)
  return {
    code: parsed.data.error.code,
    invalidFields: details.success
      ? details.data.fields.map((issue) => issue.field.split('.').at(-1) ?? issue.field)
      : [],
  }
}
