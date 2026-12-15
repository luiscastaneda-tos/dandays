import { redirect } from 'next/navigation'
import type { FieldErrors } from '@/lib/action-result'
import { createApiClient } from '@/lib/api/client'
import { readApiError } from '@/lib/api/errors'
import { routes } from '@/lib/routes'
import { personsCopy } from '@/features/persons/copy'

const { validation } = personsCopy

const messageByApiField: Partial<Record<string, { field: string; message: string }>> = {
  nickname: { field: 'nickname', message: validation.nicknameRequired },
  relationship: { field: 'relationship', message: validation.relationshipTooLong },
  birthday: { field: 'birthday', message: validation.birthdayInvalid },
  avatarPath: { field: 'avatar', message: validation.avatarInvalid },
  name: { field: 'name', message: validation.tagTooLong },
}

export function toPersonFieldErrors(invalidFields: string[]): FieldErrors | undefined {
  const fieldErrors: FieldErrors = {}
  for (const apiField of invalidFields) {
    const mapped = messageByApiField[apiField]
    if (mapped !== undefined) {
      fieldErrors[mapped.field] = [mapped.message]
    }
  }
  return Object.keys(fieldErrors).length === 0 ? undefined : fieldErrors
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
