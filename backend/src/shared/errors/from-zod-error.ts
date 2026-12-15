import type { z } from 'zod'
import { AppError } from './app-error'
import type { FieldError } from './error-catalog'

export function fromZodError(error: z.ZodError, location?: string): AppError<'VALIDATION_ERROR'> {
  const fields: FieldError[] = error.issues.map((issue) => ({
    field: [...(location === undefined ? [] : [location]), ...issue.path.map(String)].join('.'),
    message: issue.message,
  }))
  return new AppError('VALIDATION_ERROR', { fields })
}
