'use server'

import { revalidatePath } from 'next/cache'
import { z } from 'zod'
import { failure, success, type ActionResult } from '@/lib/action-result'
import { appCopy } from '@/lib/app-copy'
import { redirectOnAuthError, requireAuthenticatedApi } from '@/lib/api/auth-guard'
import { readApiError } from '@/lib/api/errors'
import { attempt } from '@/lib/attempt'
import type { AvatarUploadInput, AvatarUploadTicket } from '@/lib/avatar-upload'
import { routes } from '@/lib/routes'
import { toPersonFieldErrors } from '@/features/persons/action-helpers'
import { personsCopy } from '@/features/persons/copy'
import {
  accountFilterToApiParam,
  createPersonInputSchema,
  personAvatarUploadSchema,
  updatePersonInputSchema,
} from '@/features/persons/schemas'
import type {
  AccountFilter,
  PersonItem,
  PersonLifeStatus,
  PersonMemoriesData,
  PersonMemoriesFilter,
  PersonsListData,
  UserSearchHit,
} from '@/features/persons/types'

const { validation, toasts } = personsCopy

const DEFAULT_PAGE_LIMIT = 24

function mapPersonValidationError(errorBody: unknown): ActionResult<never> {
  const apiError = readApiError(errorBody)
  if (apiError.code === 'VALIDATION_ERROR') {
    const fieldErrors = toPersonFieldErrors(apiError.invalidFields)
    return fieldErrors === undefined
      ? failure(appCopy.errors.unexpected)
      : failure(appCopy.validation.checkFields, fieldErrors)
  }
  return failure(appCopy.errors.unexpected)
}

export async function listPersonsPageAction(input: {
  q: string
  tagId: string
  account: AccountFilter
  cursor?: string
}): Promise<ActionResult<PersonsListData>> {
  const api = await requireAuthenticatedApi()
  const trimmedQuery = input.q.trim()
  const linked = accountFilterToApiParam(input.account)
  const result = await attempt(() =>
    api.GET('/api/v1/persons', {
      params: {
        query: {
          ...(trimmedQuery !== '' ? { q: trimmedQuery } : {}),
          ...(input.tagId !== '' ? { tagId: input.tagId } : {}),
          ...(linked !== undefined ? { linked } : {}),
          ...(input.cursor !== undefined ? { cursor: input.cursor } : {}),
          limit: DEFAULT_PAGE_LIMIT,
        },
      },
    }),
  )
  if (result === null) {
    return failure(toasts.loadMoreFailed)
  }
  if (result.data === undefined) {
    redirectOnAuthError(result.response.status, result.error)
    return failure(toasts.loadMoreFailed)
  }
  return success(result.data)
}

export async function createPersonAction(input: {
  fullName?: string
  nickname?: string
  relationship: string
  birthday: string
  lifeStatus: PersonLifeStatus
  phone: string
  email: string
  avatarPath: string | null
  tagIds: string[]
}): Promise<ActionResult<PersonItem>> {
  const parsed = createPersonInputSchema.safeParse(input)
  if (!parsed.success) {
    return failure(appCopy.validation.checkFields, z.flattenError(parsed.error).fieldErrors)
  }

  const api = await requireAuthenticatedApi()
  const result = await attempt(() => api.POST('/api/v1/persons', { body: parsed.data }))
  if (result === null) {
    return failure(appCopy.errors.unexpected)
  }
  if (result.data === undefined) {
    redirectOnAuthError(result.response.status, result.error)
    return mapPersonValidationError(result.error)
  }

  revalidatePath(routes.persons)
  return success(result.data)
}

export async function updatePersonAction(
  personId: string,
  input: {
    fullName?: string
    nickname?: string
    relationship?: string
    birthday?: string
    lifeStatus?: PersonLifeStatus
    phone?: string
    email?: string
    avatarPath?: string | null
    tagIds?: string[]
  },
): Promise<ActionResult<PersonItem>> {
  const parsed = updatePersonInputSchema.safeParse(input)
  if (!parsed.success) {
    return failure(appCopy.validation.checkFields, z.flattenError(parsed.error).fieldErrors)
  }

  const api = await requireAuthenticatedApi()
  const result = await attempt(() =>
    api.PATCH('/api/v1/persons/{personId}', {
      params: { path: { personId } },
      body: parsed.data,
    }),
  )
  if (result === null) {
    return failure(appCopy.errors.unexpected)
  }
  if (result.data === undefined) {
    redirectOnAuthError(result.response.status, result.error)
    return mapPersonValidationError(result.error)
  }

  revalidatePath(routes.persons)
  revalidatePath(routes.personDetail(personId))
  return success(result.data)
}

export async function deletePersonAction(personId: string): Promise<ActionResult<null>> {
  const api = await requireAuthenticatedApi()
  const result = await attempt(() =>
    api.DELETE('/api/v1/persons/{personId}', {
      params: { path: { personId } },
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
  revalidatePath(routes.personDetail(personId))
  return success(null)
}

export async function requestPersonAvatarUploadAction(
  input: AvatarUploadInput,
): Promise<ActionResult<AvatarUploadTicket>> {
  const parsed = personAvatarUploadSchema.safeParse(input)
  if (!parsed.success) {
    const message = parsed.error.issues[0]?.message ?? validation.avatarInvalid
    return failure(appCopy.validation.checkFields, { avatar: [message] })
  }

  const api = await requireAuthenticatedApi()
  const result = await attempt(() =>
    api.POST('/api/v1/persons/avatar-upload', { body: parsed.data }),
  )
  if (result === null) {
    return failure(toasts.uploadFailed)
  }
  if (result.data === undefined) {
    redirectOnAuthError(result.response.status, result.error)
    return failure(toasts.uploadFailed)
  }

  return success({ path: result.data.path, token: result.data.token })
}

export async function searchUsersAction(rawQuery: string): Promise<ActionResult<UserSearchHit[]>> {
  const normalized = rawQuery.trim().replace(/^@+/, '')
  if (normalized.length < 2) {
    return success([])
  }

  const api = await requireAuthenticatedApi()
  const result = await attempt(() =>
    api.GET('/api/v1/users/search', {
      params: { query: { q: rawQuery.trim(), limit: 10 } },
    }),
  )
  if (result === null) {
    return failure(personsCopy.userSearch.error)
  }
  if (result.data === undefined) {
    redirectOnAuthError(result.response.status, result.error)
    return failure(personsCopy.userSearch.error)
  }
  return success(result.data.items)
}

export async function listPersonMemoriesAction(
  personId: string,
  input: { sharedBy: PersonMemoriesFilter; cursor?: string },
): Promise<ActionResult<PersonMemoriesData>> {
  const api = await requireAuthenticatedApi()
  const result = await attempt(() =>
    api.GET('/api/v1/persons/{personId}/memories', {
      params: {
        path: { personId },
        query: {
          sharedBy: input.sharedBy,
          ...(input.cursor !== undefined ? { cursor: input.cursor } : {}),
          limit: 12,
        },
      },
    }),
  )
  if (result === null || result.data === undefined) {
    if (result !== null) {
      redirectOnAuthError(result.response.status, result.error)
    }
    return failure(personsCopy.profile.memoriesLoadFailed)
  }
  return success(result.data)
}
