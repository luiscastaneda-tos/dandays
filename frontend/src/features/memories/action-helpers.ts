import { z } from 'zod'
import type { FieldErrors } from '@/lib/action-result'
import { memoriesCopy } from '@/features/memories/copy'

const { validation } = memoriesCopy

const messageByApiField: Partial<Record<string, { field: string; message: string }>> = {
  name: { field: 'name', message: validation.folderNameRequired },
  parentId: { field: 'parentId', message: validation.folderMissing },
  folderId: { field: 'folderId', message: validation.folderMissing },
  title: { field: 'title', message: validation.memoryTitleRequired },
  description: { field: 'description', message: validation.memoryDescriptionTooLong },
  happenedAt: { field: 'happenedAt', message: validation.memoryDateInvalid },
  place: { field: 'place', message: validation.memoryPlaceTooLong },
}

export function toMemoryFieldErrors(invalidFields: string[]): FieldErrors | undefined {
  const fieldErrors: FieldErrors = {}
  for (const apiField of invalidFields) {
    const mapped = messageByApiField[apiField]
    if (mapped !== undefined) {
      fieldErrors[mapped.field] = [mapped.message]
    }
  }
  return Object.keys(fieldErrors).length === 0 ? undefined : fieldErrors
}

const folderNotEmptyDetailsSchema = z.object({
  error: z.object({
    details: z.object({
      folderCount: z.number(),
      memoryCount: z.number(),
    }),
  }),
})

export function readFolderNotEmptyDetails(
  errorBody: unknown,
): { childFolderCount: number; memoryCount: number } | null {
  const parsed = folderNotEmptyDetailsSchema.safeParse(errorBody)
  if (!parsed.success) {
    return null
  }
  return {
    childFolderCount: parsed.data.error.details.folderCount,
    memoryCount: parsed.data.error.details.memoryCount,
  }
}

const planLimitDetailsSchema = z.object({
  error: z.object({
    details: z.object({
      limit: z.string(),
      used: z.number().nonnegative(),
      max: z.number().nonnegative(),
    }),
  }),
})

export function readPlanLimitDetails(
  errorBody: unknown,
): { usedBytes: number; limitBytes: number } | null {
  const parsed = planLimitDetailsSchema.safeParse(errorBody)
  if (!parsed.success) {
    return null
  }
  return {
    usedBytes: parsed.data.error.details.used,
    limitBytes: parsed.data.error.details.max,
  }
}
