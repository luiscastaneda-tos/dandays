import { redirect } from 'next/navigation'
import { z } from 'zod'
import type { FieldErrors } from '@/lib/action-result'
import { createApiClient } from '@/lib/api/client'
import { readApiError } from '@/lib/api/errors'
import { routes } from '@/lib/routes'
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
      childFolderCount: z.number(),
      memoryCount: z.number(),
    }),
  }),
})

export function readFolderNotEmptyDetails(
  errorBody: unknown,
): { childFolderCount: number; memoryCount: number } | null {
  const parsed = folderNotEmptyDetailsSchema.safeParse(errorBody)
  return parsed.success ? parsed.data.error.details : null
}

const planLimitDetailsSchema = z.object({
  error: z.object({
    details: z.object({
      usedBytes: z.number(),
      limitBytes: z.number(),
      requestedBytes: z.number().optional(),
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
    usedBytes: parsed.data.error.details.usedBytes,
    limitBytes: parsed.data.error.details.limitBytes,
  }
}

export function redirectOnAuthError(status: number, errorBody: unknown): void {
  const apiError = readApiError(errorBody)
  if (status === 401 || apiError.code === 'UNAUTHORIZED') {
    redirect(routes.authSignOut)
  }
  if (apiError.code === 'ONBOARDING_REQUIRED') {
    redirect(routes.onboarding)
  }
}

export async function requireAuthenticatedApi() {
  const client = await createApiClient()
  if (client.status === 'unauthenticated') {
    redirect(routes.authSignOut)
  }
  return client.api
}
