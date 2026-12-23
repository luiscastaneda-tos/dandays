'use server'

import { revalidatePath } from 'next/cache'
import { z } from 'zod'
import { failure, success, type ActionResult } from '@/lib/action-result'
import { redirectOnAuthError, requireAuthenticatedApi } from '@/lib/api/auth-guard'
import { readApiError } from '@/lib/api/errors'
import { attempt } from '@/lib/attempt'
import type { PersonRelationForm, PersonRelationKind } from '@/lib/person-relations'
import { routes } from '@/lib/routes'
import { personsCopy } from '@/features/persons/copy'
import type {
  CreatePersonRelationOutcome,
  PersonItem,
  PersonRelationItem,
  PersonRelationsListData,
} from '@/features/persons/types'

const { relations: copy } = personsCopy

const relationExistsSchema = z.object({
  error: z.object({
    code: z.literal('PERSON_RELATION_EXISTS'),
    details: z.object({
      relationId: z.string(),
    }),
  }),
})

export async function listPersonRelationsAction(
  personId: string,
): Promise<ActionResult<PersonRelationsListData>> {
  const api = await requireAuthenticatedApi()
  const result = await attempt(() =>
    api.GET('/api/v1/persons/{personId}/relations', {
      params: { path: { personId } },
    }),
  )
  if (result === null || result.data === undefined) {
    if (result !== null) {
      redirectOnAuthError(result.response.status, result.error)
    }
    return failure(copy.loadFailed)
  }
  return success(result.data)
}

export async function createPersonRelationAction(
  personId: string,
  input: {
    relatedPersonId: string
    kind: PersonRelationKind
    form?: PersonRelationForm
    inverseForm?: PersonRelationForm
  },
): Promise<ActionResult<CreatePersonRelationOutcome>> {
  const api = await requireAuthenticatedApi()
  const result = await attempt(() =>
    api.POST('/api/v1/persons/{personId}/relations', {
      params: { path: { personId } },
      body: {
        relatedPersonId: input.relatedPersonId,
        kind: input.kind,
        ...(input.form !== undefined ? { form: input.form } : {}),
        ...(input.inverseForm !== undefined ? { inverseForm: input.inverseForm } : {}),
      },
    }),
  )
  if (result === null) {
    return failure(copy.saveFailed)
  }
  if (result.data === undefined) {
    redirectOnAuthError(result.response.status, result.error)
    const apiError = readApiError(result.error)
    if (result.response.status === 409 || apiError.code === 'PERSON_RELATION_EXISTS') {
      const parsed = relationExistsSchema.safeParse(result.error)
      if (parsed.success) {
        return success({
          status: 'exists',
          relationId: parsed.data.error.details.relationId,
        })
      }
      return failure(copy.alreadyExistsFallback)
    }
    return failure(copy.saveFailed)
  }

  revalidatePath(routes.personDetail(personId))
  revalidatePath(routes.personDetail(input.relatedPersonId))
  return success({ status: 'created', relation: result.data })
}

export async function updatePersonRelationAction(
  personId: string,
  relationId: string,
  input: {
    kind?: PersonRelationKind
    form?: PersonRelationForm
    inverseForm?: PersonRelationForm
  },
): Promise<ActionResult<PersonRelationItem>> {
  const api = await requireAuthenticatedApi()
  const result = await attempt(() =>
    api.PATCH('/api/v1/persons/{personId}/relations/{relationId}', {
      params: { path: { personId, relationId } },
      body: input,
    }),
  )
  if (result === null) {
    return failure(copy.saveFailed)
  }
  if (result.data === undefined) {
    redirectOnAuthError(result.response.status, result.error)
    return failure(copy.saveFailed)
  }

  revalidatePath(routes.personDetail(personId))
  revalidatePath(routes.personDetail(result.data.other.personId))
  return success(result.data)
}

export async function deletePersonRelationAction(
  personId: string,
  relationId: string,
  otherPersonId?: string,
): Promise<ActionResult<null>> {
  const api = await requireAuthenticatedApi()
  const result = await attempt(() =>
    api.DELETE('/api/v1/persons/{personId}/relations/{relationId}', {
      params: { path: { personId, relationId } },
    }),
  )
  if (result === null) {
    return failure(copy.deleteFailed)
  }
  if (!result.response.ok) {
    redirectOnAuthError(result.response.status, result.error)
    return failure(copy.deleteFailed)
  }

  revalidatePath(routes.personDetail(personId))
  if (otherPersonId !== undefined) {
    revalidatePath(routes.personDetail(otherPersonId))
  }
  return success(null)
}

export async function listPersonsForRelationAction(
  query: string = '',
): Promise<ActionResult<{ items: PersonItem[]; hasMore: boolean }>> {
  const api = await requireAuthenticatedApi()
  const trimmed = query.trim()
  const result = await attempt(() =>
    api.GET('/api/v1/persons', {
      params: {
        query: {
          ...(trimmed !== '' ? { q: trimmed } : {}),
          limit: 100,
        },
      },
    }),
  )
  if (result === null || result.data === undefined) {
    if (result !== null) {
      redirectOnAuthError(result.response.status, result.error)
    }
    return failure(copy.modalPersonsLoadError)
  }
  return success({
    items: result.data.items,
    hasMore: result.data.nextCursor !== null,
  })
}
