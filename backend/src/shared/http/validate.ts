import type { z } from 'zod'
import { fromZodError } from '../errors/from-zod-error'

export type RequestPart = 'params' | 'query' | 'body'

export function parseRequestPart(
  schema: z.ZodType | undefined,
  value: unknown,
  part: RequestPart,
): unknown {
  if (schema === undefined) {
    return undefined
  }
  const result = schema.safeParse(value)
  if (!result.success) {
    throw fromZodError(result.error, part)
  }
  return result.data
}
