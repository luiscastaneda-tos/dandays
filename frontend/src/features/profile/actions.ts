'use server'

import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { z } from 'zod'
import {
  failure,
  parseFormData,
  success,
  type ActionResult,
  type FieldErrors,
  type FormActionState,
} from '@/lib/action-result'
import { appCopy } from '@/lib/app-copy'
import { createApiClient } from '@/lib/api/client'
import { readApiError } from '@/lib/api/errors'
import type { CurrentProfile } from '@/lib/api/me'
import { attempt } from '@/lib/attempt'
import type { AvatarUploadTicket } from '@/lib/avatar-upload'
import { routes } from '@/lib/routes'
import { profileCopy } from '@/features/profile/copy'
import {
  avatarUploadSchema,
  createProfileSchema,
  isValidUsername,
  normalizeUsername,
  updateProfileSchema,
} from '@/features/profile/schemas'

const { validation, errors, edit } = profileCopy

const messageByApiField: Partial<Record<string, { field: string; message: string }>> = {
  username: { field: 'username', message: validation.usernameInvalid },
  displayName: { field: 'displayName', message: validation.displayNameRequired },
  avatarPath: { field: 'avatar', message: validation.avatarInvalid },
}

function toFieldErrors(invalidFields: string[]): FieldErrors | undefined {
  const fieldErrors: FieldErrors = {}
  for (const apiField of invalidFields) {
    const mapped = messageByApiField[apiField]
    if (mapped !== undefined) {
      fieldErrors[mapped.field] = [mapped.message]
    }
  }
  return Object.keys(fieldErrors).length === 0 ? undefined : fieldErrors
}

export async function createProfileAction(
  _previous: FormActionState<null>,
  formData: FormData,
): Promise<ActionResult<null>> {
  const parsed = parseFormData(formData, createProfileSchema)
  if (!parsed.ok) {
    return parsed.result
  }

  const client = await createApiClient()
  if (client.status === 'unauthenticated') {
    redirect(routes.authSignOut)
  }

  const { username, displayName, avatarPath } = parsed.data
  const result = await attempt(() =>
    client.api.POST('/api/v1/me', {
      body: { username, displayName, avatarPath: avatarPath ?? null },
    }),
  )
  if (result === null) {
    return failure(appCopy.errors.unexpected)
  }

  if (result.data === undefined) {
    const apiError = readApiError(result.error)
    if (apiError.code === 'ALREADY_ONBOARDED') {
      return redirect(routes.home)
    }
    if (apiError.code === 'UNAUTHORIZED') {
      return redirect(routes.authSignOut)
    }
    if (apiError.code === 'USERNAME_TAKEN') {
      return failure(appCopy.validation.checkFields, { username: [validation.usernameTaken] })
    }
    if (apiError.code === 'VALIDATION_ERROR') {
      const fieldErrors = toFieldErrors(apiError.invalidFields)
      return fieldErrors === undefined
        ? failure(appCopy.errors.unexpected)
        : failure(appCopy.validation.checkFields, fieldErrors)
    }
    return failure(appCopy.errors.unexpected)
  }

  redirect(routes.home)
}

export async function updateProfileAction(input: {
  displayName?: string
  username?: string
  avatarPath?: string | null
}): Promise<ActionResult<CurrentProfile>> {
  const parsed = updateProfileSchema.safeParse(input)
  if (!parsed.success) {
    return failure(appCopy.validation.checkFields, z.flattenError(parsed.error).fieldErrors)
  }

  const client = await createApiClient()
  if (client.status === 'unauthenticated') {
    redirect(routes.authSignOut)
  }

  const result = await attempt(() =>
    client.api.PATCH('/api/v1/me', {
      body: parsed.data,
    }),
  )
  if (result === null) {
    return failure(edit.saveError)
  }

  if (result.data === undefined) {
    const apiError = readApiError(result.error)
    if (apiError.code === 'UNAUTHORIZED') {
      return redirect(routes.authSignOut)
    }
    if (apiError.code === 'ONBOARDING_REQUIRED') {
      return redirect(routes.onboarding)
    }
    if (apiError.code === 'USERNAME_TAKEN') {
      return failure(appCopy.validation.checkFields, { username: [validation.usernameTaken] })
    }
    if (apiError.code === 'VALIDATION_ERROR') {
      const fieldErrors = toFieldErrors(apiError.invalidFields)
      return fieldErrors === undefined
        ? failure(edit.saveError)
        : failure(appCopy.validation.checkFields, fieldErrors)
    }
    return failure(edit.saveError)
  }

  revalidatePath('/', 'layout')
  return success(result.data)
}

export type UsernameAvailabilityResponse = {
  available: boolean
  suggestions: string[]
}

export async function checkUsernameAvailabilityAction(
  candidate: string,
): Promise<UsernameAvailabilityResponse | null> {
  const username = normalizeUsername(candidate)
  if (!isValidUsername(username)) {
    return null
  }

  const client = await createApiClient()
  if (client.status === 'unauthenticated') {
    return null
  }

  const result = await attempt(() =>
    client.api.GET('/api/v1/usernames/{username}/availability', {
      params: { path: { username } },
    }),
  )
  if (result?.data === undefined) {
    return null
  }
  return {
    available: result.data.available,
    suggestions: result.data.suggestions,
  }
}

export async function requestAvatarUploadAction(input: {
  contentType: string
  sizeBytes: number
}): Promise<ActionResult<AvatarUploadTicket>> {
  const parsed = avatarUploadSchema.safeParse(input)
  if (!parsed.success) {
    const message = parsed.error.issues[0]?.message ?? validation.avatarInvalid
    return failure(appCopy.validation.checkFields, { avatar: [message] })
  }

  const client = await createApiClient()
  if (client.status === 'unauthenticated') {
    redirect(routes.authSignOut)
  }

  const result = await attempt(() =>
    client.api.POST('/api/v1/me/avatar-upload', { body: parsed.data }),
  )
  if (result === null) {
    return failure(errors.uploadFailed)
  }
  if (result.data === undefined) {
    if (result.response.status === 401 || readApiError(result.error).code === 'UNAUTHORIZED') {
      redirect(routes.authSignOut)
    }
    return failure(errors.uploadFailed)
  }

  return success({ path: result.data.path, token: result.data.token })
}
