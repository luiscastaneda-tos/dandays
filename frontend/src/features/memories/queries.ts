import 'server-only'
import { redirect } from 'next/navigation'
import { redirectOnAuthError } from '@/lib/api/auth-guard'
import { createApiClient } from '@/lib/api/client'
import { readApiError } from '@/lib/api/errors'
import { attempt } from '@/lib/attempt'
import { routes } from '@/lib/routes'
import { isUuid } from '@/features/memories/schemas'
import type {
  FolderDetail,
  FolderOption,
  FolderSummary,
  MediaListData,
  MemoriesListData,
  MemoryDetail,
  MemorySort,
  MemoryYearItem,
  OnThisDayData,
  SearchResponseData,
  SearchScope,
  SharedByOwnerData,
  SharedGroupsData,
} from '@/features/memories/types'

const ROOT_RECENT_LIMIT = 4
const FOLDER_MEMORIES_LIMIT = 24
const TIMELINE_LIMIT = 20
const SHARED_GROUPS_LIMIT = 10
const SHARED_OWNER_LIMIT = 20
const MEMORY_MEDIA_LIMIT = 50
const MAX_TREE_DEPTH = 10

type ApiInstance = Extract<Awaited<ReturnType<typeof createApiClient>>, { status: 'ready' }>['api']

async function buildFolderTree(
  api: ApiInstance,
  rootItems?: readonly FolderSummary[],
): Promise<FolderOption[]> {
  let currentLevel: readonly FolderSummary[]
  if (rootItems !== undefined) {
    currentLevel = rootItems
  } else {
    const rootRes = await attempt(() => api.GET('/api/v1/folders'))
    if (rootRes === null || rootRes.data === undefined) {
      if (rootRes !== null) {
        redirectOnAuthError(rootRes.response.status, rootRes.error)
      }
      return []
    }
    currentLevel = rootRes.data.items
  }

  const childrenByParent = new Map<string | null, FolderSummary[]>()
  childrenByParent.set(null, [...currentLevel])

  let parentsToExpand = currentLevel.filter((folder) => folder.folderCount > 0)
  for (let depth = 1; depth < MAX_TREE_DEPTH && parentsToExpand.length > 0; depth += 1) {
    const batch = await attempt(() =>
      Promise.all(
        parentsToExpand.map((parent) =>
          api.GET('/api/v1/folders', {
            params: { query: { parentId: parent.id } },
          }),
        ),
      ),
    )
    if (batch === null) {
      break
    }
    const nextExpand: FolderSummary[] = []
    for (let index = 0; index < parentsToExpand.length; index += 1) {
      const parent = parentsToExpand[index]
      const res = batch[index]
      if (parent === undefined || res === undefined || res.data === undefined) {
        continue
      }
      childrenByParent.set(parent.id, [...res.data.items])
      for (const child of res.data.items) {
        if (child.folderCount > 0) {
          nextExpand.push(child)
        }
      }
    }
    parentsToExpand = nextExpand
  }

  const flattened: FolderOption[] = []
  function visit(parentId: string | null, depth: number) {
    const siblings = childrenByParent.get(parentId) ?? []
    for (const folder of siblings) {
      flattened.push({
        id: folder.id,
        name: folder.name,
        parentId: folder.parentId,
        depth,
        access: folder.access,
      })
      visit(folder.id, depth + 1)
    }
  }
  visit(null, 0)
  return flattened
}

export type MemoriesRootLoadResult =
  | {
      status: 'ok'
      folders: FolderSummary[]
      recentMemories: MemoriesListData['items']
      folderOptions: FolderOption[]
    }
  | { status: 'error' }

export async function loadMemoriesRootData(): Promise<MemoriesRootLoadResult> {
  const client = await createApiClient()
  if (client.status === 'unauthenticated') {
    redirect(routes.authSignOut)
  }

  const loaded = await attempt(() =>
    Promise.all([
      client.api.GET('/api/v1/folders'),
      client.api.GET('/api/v1/memories', {
        params: { query: { sort: 'recent', limit: ROOT_RECENT_LIMIT } },
      }),
    ]),
  )
  if (loaded === null) {
    return { status: 'error' }
  }

  const [foldersRes, recentRes] = loaded
  if (foldersRes.data === undefined) {
    redirectOnAuthError(foldersRes.response.status, foldersRes.error)
    return { status: 'error' }
  }
  if (recentRes.data === undefined) {
    redirectOnAuthError(recentRes.response.status, recentRes.error)
    return { status: 'error' }
  }

  const folderOptions = await buildFolderTree(client.api, foldersRes.data.items)

  return {
    status: 'ok',
    folders: foldersRes.data.items,
    recentMemories: recentRes.data.items,
    folderOptions,
  }
}

export type FolderDetailLoadResult =
  | {
      status: 'ok'
      folder: FolderDetail
      subfolders: FolderSummary[]
      memories: MemoriesListData
      folderOptions: FolderOption[]
    }
  | { status: 'not_found' }
  | { status: 'error' }

export async function loadFolderDetailData(
  folderId: string,
  sort: MemorySort,
): Promise<FolderDetailLoadResult> {
  if (!isUuid(folderId)) {
    return { status: 'not_found' }
  }

  const client = await createApiClient()
  if (client.status === 'unauthenticated') {
    redirect(routes.authSignOut)
  }

  const loaded = await attempt(() =>
    Promise.all([
      client.api.GET('/api/v1/folders/{folderId}', {
        params: { path: { folderId } },
      }),
      client.api.GET('/api/v1/folders', {
        params: { query: { parentId: folderId } },
      }),
      client.api.GET('/api/v1/folders/{folderId}/memories', {
        params: { path: { folderId }, query: { sort, limit: FOLDER_MEMORIES_LIMIT } },
      }),
    ]),
  )
  if (loaded === null) {
    return { status: 'error' }
  }

  const [folderRes, subfoldersRes, memoriesRes] = loaded
  if (folderRes.data === undefined) {
    redirectOnAuthError(folderRes.response.status, folderRes.error)
    const apiError = readApiError(folderRes.error)
    if (folderRes.response.status === 404 || apiError.code === 'NOT_FOUND') {
      return { status: 'not_found' }
    }
    return { status: 'error' }
  }
  if (subfoldersRes.data === undefined) {
    redirectOnAuthError(subfoldersRes.response.status, subfoldersRes.error)
    return { status: 'error' }
  }
  if (memoriesRes.data === undefined) {
    redirectOnAuthError(memoriesRes.response.status, memoriesRes.error)
    return { status: 'error' }
  }

  const folderOptions =
    folderRes.data.viewer.role === 'owner' ? await buildFolderTree(client.api) : []

  return {
    status: 'ok',
    folder: folderRes.data,
    subfolders: subfoldersRes.data.items,
    memories: memoriesRes.data,
    folderOptions,
  }
}

export type MemoryDetailLoadResult =
  | {
      status: 'ok'
      memory: MemoryDetail
      media: MediaListData
      folderOptions: FolderOption[]
    }
  | { status: 'not_found' }
  | { status: 'error' }

export async function loadMemoryDetailData(memoryId: string): Promise<MemoryDetailLoadResult> {
  if (!isUuid(memoryId)) {
    return { status: 'not_found' }
  }

  const client = await createApiClient()
  if (client.status === 'unauthenticated') {
    redirect(routes.authSignOut)
  }

  const loaded = await attempt(() =>
    Promise.all([
      client.api.GET('/api/v1/memories/{memoryId}', {
        params: { path: { memoryId } },
      }),
      client.api.GET('/api/v1/memories/{memoryId}/media', {
        params: { path: { memoryId }, query: { limit: MEMORY_MEDIA_LIMIT } },
      }),
    ]),
  )
  if (loaded === null) {
    return { status: 'error' }
  }

  const [memoryRes, mediaRes] = loaded
  if (memoryRes.data === undefined) {
    redirectOnAuthError(memoryRes.response.status, memoryRes.error)
    const apiError = readApiError(memoryRes.error)
    if (memoryRes.response.status === 404 || apiError.code === 'NOT_FOUND') {
      return { status: 'not_found' }
    }
    return { status: 'error' }
  }
  if (mediaRes.data === undefined) {
    redirectOnAuthError(mediaRes.response.status, mediaRes.error)
    return { status: 'error' }
  }

  const folderOptions =
    memoryRes.data.viewer.role === 'owner' ? await buildFolderTree(client.api) : []

  return {
    status: 'ok',
    memory: memoryRes.data,
    media: mediaRes.data,
    folderOptions,
  }
}

export type MemoryGalleryLoadResult =
  | { status: 'ok'; memory: MemoryDetail; media: MediaListData }
  | { status: 'not_found' }
  | { status: 'error' }

export async function loadMemoryGalleryData(memoryId: string): Promise<MemoryGalleryLoadResult> {
  if (!isUuid(memoryId)) {
    return { status: 'not_found' }
  }

  const client = await createApiClient()
  if (client.status === 'unauthenticated') {
    redirect(routes.authSignOut)
  }

  const loaded = await attempt(() =>
    Promise.all([
      client.api.GET('/api/v1/memories/{memoryId}', {
        params: { path: { memoryId } },
      }),
      client.api.GET('/api/v1/memories/{memoryId}/media', {
        params: { path: { memoryId }, query: { limit: MEMORY_MEDIA_LIMIT } },
      }),
    ]),
  )
  if (loaded === null) {
    return { status: 'error' }
  }

  const [memoryRes, mediaRes] = loaded
  if (memoryRes.data === undefined) {
    redirectOnAuthError(memoryRes.response.status, memoryRes.error)
    const apiError = readApiError(memoryRes.error)
    if (memoryRes.response.status === 404 || apiError.code === 'NOT_FOUND') {
      return { status: 'not_found' }
    }
    return { status: 'error' }
  }
  if (mediaRes.data === undefined) {
    redirectOnAuthError(mediaRes.response.status, mediaRes.error)
    return { status: 'error' }
  }

  return { status: 'ok', memory: memoryRes.data, media: mediaRes.data }
}

export type MemoriesTimelineLoadResult =
  | {
      status: 'ok'
      folders: FolderSummary[]
      years: MemoryYearItem[]
      memories: MemoriesListData
    }
  | { status: 'error' }

export async function loadMemoriesTimelineData(input: {
  year?: number
  folderId?: string
}): Promise<MemoriesTimelineLoadResult> {
  const client = await createApiClient()
  if (client.status === 'unauthenticated') {
    redirect(routes.authSignOut)
  }

  const loaded = await attempt(() =>
    Promise.all([
      client.api.GET('/api/v1/folders'),
      client.api.GET('/api/v1/memories/years', {
        params: {
          query: input.folderId !== undefined ? { folderId: input.folderId } : {},
        },
      }),
      client.api.GET('/api/v1/memories', {
        params: {
          query: {
            sort: 'happened',
            ...(input.year !== undefined ? { year: input.year } : {}),
            ...(input.folderId !== undefined ? { folderId: input.folderId } : {}),
            limit: TIMELINE_LIMIT,
          },
        },
      }),
    ]),
  )
  if (loaded === null) {
    return { status: 'error' }
  }

  const [foldersRes, yearsRes, memoriesRes] = loaded
  if (foldersRes.data === undefined) {
    redirectOnAuthError(foldersRes.response.status, foldersRes.error)
    return { status: 'error' }
  }
  if (yearsRes.data === undefined) {
    redirectOnAuthError(yearsRes.response.status, yearsRes.error)
    return { status: 'error' }
  }
  if (memoriesRes.data === undefined) {
    redirectOnAuthError(memoriesRes.response.status, memoriesRes.error)
    return { status: 'error' }
  }

  return {
    status: 'ok',
    folders: foldersRes.data.items,
    years: yearsRes.data.items,
    memories: memoriesRes.data,
  }
}

export type SharedGroupsLoadResult = { status: 'ok'; data: SharedGroupsData } | { status: 'error' }

export async function loadSharedGroupsData(): Promise<SharedGroupsLoadResult> {
  const client = await createApiClient()
  if (client.status === 'unauthenticated') {
    redirect(routes.authSignOut)
  }

  const res = await attempt(() =>
    client.api.GET('/api/v1/shared', {
      params: { query: { limit: SHARED_GROUPS_LIMIT } },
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

export type SharedByOwnerLoadResult =
  { status: 'ok'; data: SharedByOwnerData } | { status: 'not_found' } | { status: 'error' }

export async function loadSharedByOwnerData(ownerUserId: string): Promise<SharedByOwnerLoadResult> {
  if (!isUuid(ownerUserId)) {
    return { status: 'not_found' }
  }

  const client = await createApiClient()
  if (client.status === 'unauthenticated') {
    redirect(routes.authSignOut)
  }

  const res = await attempt(() =>
    client.api.GET('/api/v1/shared/{ownerUserId}', {
      params: { path: { ownerUserId }, query: { limit: SHARED_OWNER_LIMIT } },
    }),
  )
  if (res === null) {
    return { status: 'error' }
  }
  if (res.data === undefined) {
    redirectOnAuthError(res.response.status, res.error)
    const apiError = readApiError(res.error)
    if (res.response.status === 404 || apiError.code === 'NOT_FOUND') {
      return { status: 'not_found' }
    }
    return { status: 'error' }
  }
  return { status: 'ok', data: res.data }
}

export type OnThisDayLoadResult = { status: 'ok'; data: OnThisDayData } | { status: 'error' }

export async function loadOnThisDay(date: string): Promise<OnThisDayLoadResult> {
  const client = await createApiClient()
  if (client.status === 'unauthenticated') {
    redirect(routes.authSignOut)
  }
  const res = await attempt(() =>
    client.api.GET('/api/v1/memories/on-this-day', {
      params: { query: { date } },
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

export type SearchLoadResult = { status: 'ok'; data: SearchResponseData } | { status: 'error' }

export async function loadMemoriesSearchData(
  query: string,
  scope: SearchScope,
): Promise<SearchLoadResult> {
  const client = await createApiClient()
  if (client.status === 'unauthenticated') {
    redirect(routes.authSignOut)
  }
  const res = await attempt(() =>
    client.api.GET('/api/v1/search', {
      params: { query: { q: query, scope, limit: 20 } },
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
