import { z } from 'zod'
import { appCopy } from '@/lib/app-copy'

export type FieldErrors = Partial<Record<string, string[]>>

export type ActionError = {
  message: string
  fieldErrors?: FieldErrors
}

export type ActionFailure = { ok: false; error: ActionError }

export type ActionResult<T> = { ok: true; data: T } | ActionFailure

export type FormActionState<T> = ActionResult<T> | null

export function success<T>(data: T): ActionResult<T> {
  return { ok: true, data }
}

export function failure(message: string, fieldErrors?: FieldErrors): ActionFailure {
  return fieldErrors === undefined
    ? { ok: false, error: { message } }
    : { ok: false, error: { message, fieldErrors } }
}

export function parseFormData<T>(
  formData: FormData,
  schema: z.ZodType<T>,
): { ok: true; data: T } | { ok: false; result: ActionFailure } {
  const parsed = schema.safeParse(Object.fromEntries(formData))
  if (!parsed.success) {
    return {
      ok: false,
      result: failure(appCopy.validation.checkFields, z.flattenError(parsed.error).fieldErrors),
    }
  }
  return { ok: true, data: parsed.data }
}

export function fieldErrorOf<T>(state: FormActionState<T>, field: string): string | undefined {
  if (state === null || state.ok) {
    return undefined
  }
  return state.error.fieldErrors?.[field]?.[0]
}
