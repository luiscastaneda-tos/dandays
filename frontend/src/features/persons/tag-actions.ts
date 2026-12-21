'use server'

import { revalidatePath } from 'next/cache'
import { failure, success, type ActionResult } from '@/lib/action-result'
import { appCopy } from '@/lib/app-copy'
import { redirectOnAuthError, requireAuthenticatedApi } from '@/lib/api/auth-guard'
import { readApiError } from '@/lib/api/errors'
import { attempt } from '@/lib/attempt'
import { routes } from '@/lib/routes'
import { toPersonFieldErrors } from '@/features/persons/action-helpers'
import { personsCopy } from '@/features/persons/copy'
import { tagNameSchema } from '@/features/persons/schemas'
import type { TagItem } from '@/features/persons/types'

const { validation } = personsCopy

function mapTagMutationError(errorBody: unknown): ActionResult<never> {
  const apiError = readApiError(errorBody)
  if (apiError.code === 'TAG_ALREADY_EXISTS') {
    return failure(appCopy.validation.checkFields, { name: [validation.tagAlreadyExists] })
  }
  if (apiError.code === 'VALIDATION_ERROR') {
    const fieldErrors = toPersonFieldErrors(apiError.invalidFields)
    return fieldErrors === undefined
      ? failure(appCopy.errors.unexpected)
      : failure(appCopy.validation.checkFields, fieldErrors)
  }
  return failure(appCopy.errors.unexpected)
}

export async function listTagsAction(): Promise<ActionResult<TagItem[]>> {
  const api = await requireAuthenticatedApi()
  const result = await attempt(() => api.GET('/api/v1/tags'))
  if (result === null) {
    return failure(appCopy.errors.unexpected)
  }
  if (result.data === undefined) {
    redirectOnAuthError(result.response.status, result.error)
    return failure(appCopy.errors.unexpected)
  }
  return success(result.data.items)
}

export async function createTagAction(name: string): Promise<ActionResult<TagItem>> {
  const parsed = tagNameSchema.safeParse(name)
  if (!parsed.success) {
    return failure(appCopy.validation.checkFields, {
      name: [parsed.error.issues[0]?.message ?? validation.tagRequired],
    })
  }

  const api = await requireAuthenticatedApi()
  const result = await attempt(() => api.POST('/api/v1/tags', { body: { name: parsed.data } }))
  if (result === null) {
    return failure(appCopy.errors.unexpected)
  }
  if (result.data === undefined) {
    redirectOnAuthError(result.response.status, result.error)
    return mapTagMutationError(result.error)
  }

  revalidatePath(routes.persons)
  return success(result.data)
}

export async function renameTagAction(tagId: string, name: string): Promise<ActionResult<TagItem>> {
  const parsed = tagNameSchema.safeParse(name)
  if (!parsed.success) {
    return failure(appCopy.validation.checkFields, {
      name: [parsed.error.issues[0]?.message ?? validation.tagRequired],
    })
  }

  const api = await requireAuthenticatedApi()
  const result = await attempt(() =>
    api.PATCH('/api/v1/tags/{tagId}', {
      params: { path: { tagId } },
      body: { name: parsed.data },
    }),
  )
  if (result === null) {
    return failure(appCopy.errors.unexpected)
  }
  if (result.data === undefined) {
    redirectOnAuthError(result.response.status, result.error)
    return mapTagMutationError(result.error)
  }

  revalidatePath(routes.persons)
  return success(result.data)
}

export async function deleteTagAction(tagId: string): Promise<ActionResult<null>> {
  const api = await requireAuthenticatedApi()
  const result = await attempt(() =>
    api.DELETE('/api/v1/tags/{tagId}', {
      params: { path: { tagId } },
    }),
  )
  if (result === null) {
    return failure(appCopy.errors.unexpected)
  }
  if (!result.response.ok) {
    redirectOnAuthError(result.response.status, result.error)
    return failure(appCopy.errors.unexpected)
  }

  revalidatePath(routes.persons)
  return success(null)
}
