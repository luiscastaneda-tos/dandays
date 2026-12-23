import 'server-only'
import { redirect } from 'next/navigation'
import { redirectOnAuthError } from '@/lib/api/auth-guard'
import { createApiClient } from '@/lib/api/client'
import { readApiError } from '@/lib/api/errors'
import { attempt } from '@/lib/attempt'
import { routes } from '@/lib/routes'
import { accountFilterToApiParam } from '@/features/persons/schemas'
import type {
  PersonItem,
  PersonMemoriesData,
  PersonRelationsListData,
  PersonsFilters,
  PersonsGraphData,
  PersonsListData,
  TagItem,
  UpcomingBirthdaysData,
} from '@/features/persons/types'

const DEFAULT_PERSONS_LIMIT = 24
const PERSON_MEMORIES_LIMIT = 12
const UPCOMING_BIRTHDAYS_LIMIT = 4

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export type PersonsPageLoadResult =
  { status: 'ok'; persons: PersonsListData; tags: TagItem[] } | { status: 'error' }

export type PersonsGraphLoadResult =
  | { status: 'ok'; graph: PersonsGraphData; tags: TagItem[]; activeTagId: string }
  | { status: 'error' }

export type PersonDetailLoadResult =
  | { status: 'ok'; person: PersonItem; tags: TagItem[]; memories: PersonMemoriesData }
  | { status: 'not_found' }
  | { status: 'error' }

export async function loadPersonsPageData(filters: PersonsFilters): Promise<PersonsPageLoadResult> {
  const client = await createApiClient()
  if (client.status === 'unauthenticated') {
    redirect(routes.authSignOut)
  }

  const trimmedQuery = filters.q.trim()
  const validTagId = UUID_PATTERN.test(filters.tagId) ? filters.tagId : undefined
  const linked = accountFilterToApiParam(filters.account)

  const loaded = await attempt(() =>
    Promise.all([
      client.api.GET('/api/v1/persons', {
        params: {
          query: {
            ...(trimmedQuery !== '' ? { q: trimmedQuery } : {}),
            ...(validTagId !== undefined ? { tagId: validTagId } : {}),
            ...(linked !== undefined ? { linked } : {}),
            limit: DEFAULT_PERSONS_LIMIT,
          },
        },
      }),
      client.api.GET('/api/v1/tags'),
    ]),
  )
  if (loaded === null) {
    return { status: 'error' }
  }

  const [personsRes, tagsRes] = loaded
  if (personsRes.data === undefined) {
    redirectOnAuthError(personsRes.response.status, personsRes.error)
    return { status: 'error' }
  }
  if (tagsRes.data === undefined) {
    redirectOnAuthError(tagsRes.response.status, tagsRes.error)
    return { status: 'error' }
  }

  return {
    status: 'ok',
    persons: personsRes.data,
    tags: tagsRes.data.items,
  }
}

export async function loadPersonsGraphData(rawTagId: string): Promise<PersonsGraphLoadResult> {
  const client = await createApiClient()
  if (client.status === 'unauthenticated') {
    redirect(routes.authSignOut)
  }

  const validTagId = UUID_PATTERN.test(rawTagId) ? rawTagId : undefined
  const loaded = await attempt(() =>
    Promise.all([
      client.api.GET('/api/v1/persons/graph', {
        params: {
          query: validTagId === undefined ? {} : { tagId: validTagId },
        },
      }),
      client.api.GET('/api/v1/tags'),
    ]),
  )
  if (loaded === null) {
    return { status: 'error' }
  }

  const [graphRes, tagsRes] = loaded
  if (tagsRes.data === undefined) {
    redirectOnAuthError(tagsRes.response.status, tagsRes.error)
    return { status: 'error' }
  }

  if (graphRes.data === undefined) {
    redirectOnAuthError(graphRes.response.status, graphRes.error)
    if (
      validTagId !== undefined &&
      (graphRes.response.status === 404 || readApiError(graphRes.error).code === 'NOT_FOUND')
    ) {
      const fallbackRes = await attempt(() =>
        client.api.GET('/api/v1/persons/graph', { params: { query: {} } }),
      )
      if (fallbackRes !== null && fallbackRes.data !== undefined) {
        return {
          status: 'ok',
          graph: fallbackRes.data,
          tags: tagsRes.data.items,
          activeTagId: '',
        }
      }
    }
    return { status: 'error' }
  }

  return {
    status: 'ok',
    graph: graphRes.data,
    tags: tagsRes.data.items,
    activeTagId: validTagId ?? '',
  }
}

export async function loadPersonDetailData(personId: string): Promise<PersonDetailLoadResult> {
  if (!UUID_PATTERN.test(personId)) {
    return { status: 'not_found' }
  }

  const client = await createApiClient()
  if (client.status === 'unauthenticated') {
    redirect(routes.authSignOut)
  }

  const loaded = await attempt(() =>
    Promise.all([
      client.api.GET('/api/v1/persons/{personId}', {
        params: { path: { personId } },
      }),
      client.api.GET('/api/v1/tags'),
      client.api.GET('/api/v1/persons/{personId}/memories', {
        params: { path: { personId }, query: { sharedBy: 'all', limit: PERSON_MEMORIES_LIMIT } },
      }),
    ]),
  )
  if (loaded === null) {
    return { status: 'error' }
  }

  const [personRes, tagsRes, memoriesRes] = loaded
  if (personRes.data === undefined) {
    redirectOnAuthError(personRes.response.status, personRes.error)
    const apiError = readApiError(personRes.error)
    if (personRes.response.status === 404 || apiError.code === 'NOT_FOUND') {
      return { status: 'not_found' }
    }
    return { status: 'error' }
  }
  if (tagsRes.data === undefined) {
    redirectOnAuthError(tagsRes.response.status, tagsRes.error)
    return { status: 'error' }
  }

  const memories: PersonMemoriesData = memoriesRes.data ?? {
    items: [],
    counts: { all: 0, me: 0, them: 0 },
    nextCursor: null,
  }

  return {
    status: 'ok',
    person: personRes.data,
    tags: tagsRes.data.items,
    memories,
  }
}

export type UpcomingBirthdaysLoadResult =
  { status: 'ok'; data: UpcomingBirthdaysData } | { status: 'error' }

export async function loadUpcomingBirthdays(date: string): Promise<UpcomingBirthdaysLoadResult> {
  const client = await createApiClient()
  if (client.status === 'unauthenticated') {
    redirect(routes.authSignOut)
  }
  const res = await attempt(() =>
    client.api.GET('/api/v1/persons/birthdays', {
      params: { query: { date, limit: UPCOMING_BIRTHDAYS_LIMIT } },
    }),
  )
  if (res === null || res.data === undefined) {
    if (res !== null) {
      redirectOnAuthError(res.response.status, res.error)
    }
    return { status: 'error' }
  }
  return { status: 'ok', data: res.data }
}

export type PersonRelationsLoadResult =
  { status: 'ok'; data: PersonRelationsListData } | { status: 'error' }

export async function getPersonRelations(personId: string): Promise<PersonRelationsLoadResult> {
  if (!UUID_PATTERN.test(personId)) {
    return { status: 'ok', data: { items: [], count: 0 } }
  }

  const client = await createApiClient()
  if (client.status === 'unauthenticated') {
    redirect(routes.authSignOut)
  }

  const res = await attempt(() =>
    client.api.GET('/api/v1/persons/{personId}/relations', {
      params: { path: { personId } },
    }),
  )
  if (res === null || res.data === undefined) {
    if (res !== null) {
      redirectOnAuthError(res.response.status, res.error)
    }
    return { status: 'error' }
  }
  return { status: 'ok', data: res.data }
}
