'use server'

import { revalidatePath } from 'next/cache'
import { failure, success, type ActionResult } from '@/lib/action-result'
import { appCopy } from '@/lib/app-copy'
import { redirectOnAuthError, requireAuthenticatedApi } from '@/lib/api/auth-guard'
import { attempt } from '@/lib/attempt'
import { routes } from '@/lib/routes'
import { memoriesCopy } from '@/features/memories/copy'
import type {
  CommentItem,
  CommentsListData,
  FolderAccessData,
  LikeStateData,
  LikesListData,
  MemoriesListData,
  MemoryAccessData,
  MemoryPrivacyInput,
  ReactionKind,
  SearchResponseData,
  SearchScope,
  ShareCandidate,
  SharedByOwnerData,
  SharedGroupsData,
} from '@/features/memories/types'

export async function listCommentsAction(
  memoryId: string,
  input?: { mediaId?: string; cursor?: string; limit?: number },
): Promise<ActionResult<CommentsListData>> {
  const api = await requireAuthenticatedApi()
  const result = await attempt(() =>
    api.GET('/api/v1/memories/{memoryId}/comments', {
      params: {
        path: { memoryId },
        query: {
          ...(input?.mediaId !== undefined ? { mediaId: input.mediaId } : {}),
          ...(input?.cursor !== undefined ? { cursor: input.cursor } : {}),
          limit: input?.limit ?? 20,
        },
      },
    }),
  )
  if (result === null || result.data === undefined) {
    if (result !== null) {
      redirectOnAuthError(result.response.status, result.error)
    }
    return failure(memoriesCopy.toasts.loadMoreFailed)
  }
  return success(result.data)
}

export async function createCommentAction(
  memoryId: string,
  input: { body: string; mediaId?: string | null },
): Promise<ActionResult<CommentItem>> {
  const trimmed = input.body.trim()
  if (trimmed === '') {
    return failure(memoriesCopy.comments.emptyValidation)
  }
  const api = await requireAuthenticatedApi()
  const result = await attempt(() =>
    api.POST('/api/v1/memories/{memoryId}/comments', {
      params: { path: { memoryId } },
      body: {
        body: trimmed,
        ...(input.mediaId !== undefined ? { mediaId: input.mediaId } : {}),
      },
    }),
  )
  if (result === null || result.data === undefined) {
    if (result !== null) {
      redirectOnAuthError(result.response.status, result.error)
    }
    return failure(appCopy.errors.unexpected)
  }
  revalidatePath(routes.memoryDetail(memoryId))
  revalidatePath(routes.memoryPhotos(memoryId))
  return success(result.data)
}

export async function deleteCommentAction(
  commentId: string,
  memoryId: string,
): Promise<ActionResult<null>> {
  const api = await requireAuthenticatedApi()
  const result = await attempt(() =>
    api.DELETE('/api/v1/comments/{commentId}', {
      params: { path: { commentId } },
    }),
  )
  if (result === null || !result.response.ok) {
    if (result !== null) {
      redirectOnAuthError(result.response.status, result.error)
    }
    return failure(appCopy.errors.unexpected)
  }
  revalidatePath(routes.memoryDetail(memoryId))
  return success(null)
}

function handleReactionResponse(
  memoryId: string,
  result: {
    data?: LikeStateData
    response: Response
    error?: unknown
  } | null,
): ActionResult<LikeStateData> {
  if (result === null || result.data === undefined) {
    if (result !== null) {
      redirectOnAuthError(result.response.status, result.error)
    }
    return failure(appCopy.errors.unexpected)
  }
  revalidatePath(routes.memoryDetail(memoryId))
  revalidatePath(routes.memoryPhotos(memoryId))
  return success(result.data)
}

export async function setMemoryReactionAction(
  memoryId: string,
  kind: ReactionKind | null,
): Promise<ActionResult<LikeStateData>> {
  const api = await requireAuthenticatedApi()
  const result = await attempt(() =>
    kind !== null
      ? api.PUT('/api/v1/memories/{memoryId}/like', {
          params: { path: { memoryId } },
          body: { kind },
        })
      : api.DELETE('/api/v1/memories/{memoryId}/like', { params: { path: { memoryId } } }),
  )
  return handleReactionResponse(memoryId, result)
}

export async function setMediaReactionAction(
  mediaId: string,
  memoryId: string,
  kind: ReactionKind | null,
): Promise<ActionResult<LikeStateData>> {
  const api = await requireAuthenticatedApi()
  const result = await attempt(() =>
    kind !== null
      ? api.PUT('/api/v1/media/{mediaId}/like', {
          params: { path: { mediaId } },
          body: { kind },
        })
      : api.DELETE('/api/v1/media/{mediaId}/like', { params: { path: { mediaId } } }),
  )
  return handleReactionResponse(memoryId, result)
}

export async function listLikesAction(
  memoryId: string,
  input?: { mediaId?: string; kind?: ReactionKind; cursor?: string },
): Promise<ActionResult<LikesListData>> {
  const api = await requireAuthenticatedApi()
  const result = await attempt(() =>
    api.GET('/api/v1/memories/{memoryId}/likes', {
      params: {
        path: { memoryId },
        query: {
          ...(input?.mediaId !== undefined ? { mediaId: input.mediaId } : {}),
          ...(input?.kind !== undefined ? { kind: input.kind } : {}),
          ...(input?.cursor !== undefined ? { cursor: input.cursor } : {}),
          limit: 20,
        },
      },
    }),
  )
  if (result === null || result.data === undefined) {
    if (result !== null) {
      redirectOnAuthError(result.response.status, result.error)
    }
    return failure(memoriesCopy.toasts.loadMoreFailed)
  }
  return success(result.data)
}

export async function getFolderAccessAction(
  folderId: string,
): Promise<ActionResult<FolderAccessData>> {
  const api = await requireAuthenticatedApi()
  const result = await attempt(() =>
    api.GET('/api/v1/folders/{folderId}/access', {
      params: { path: { folderId } },
    }),
  )
  if (result === null || result.data === undefined) {
    if (result !== null) {
      redirectOnAuthError(result.response.status, result.error)
    }
    return failure(appCopy.errors.unexpected)
  }
  return success(result.data)
}

export async function updateFolderAccessAction(
  folderId: string,
  input: {
    inheritsAccess: boolean
    grants: ({ personId: string } | { tagId: string })[]
  },
): Promise<ActionResult<FolderAccessData>> {
  const api = await requireAuthenticatedApi()
  const result = await attempt(() =>
    api.PUT('/api/v1/folders/{folderId}/access', {
      params: { path: { folderId } },
      body: input,
    }),
  )
  if (result === null || result.data === undefined) {
    if (result !== null) {
      redirectOnAuthError(result.response.status, result.error)
    }
    return failure(appCopy.errors.unexpected)
  }
  revalidatePath(routes.memories)
  revalidatePath(routes.folderDetail(folderId))
  return success(result.data)
}

export async function getMemoryAccessAction(
  memoryId: string,
): Promise<ActionResult<MemoryAccessData>> {
  const api = await requireAuthenticatedApi()
  const result = await attempt(() =>
    api.GET('/api/v1/memories/{memoryId}/access', {
      params: { path: { memoryId } },
    }),
  )
  if (result === null || result.data === undefined) {
    if (result !== null) {
      redirectOnAuthError(result.response.status, result.error)
    }
    return failure(appCopy.errors.unexpected)
  }
  return success(result.data)
}

export async function updateMemoryAccessAction(
  memoryId: string,
  folderId: string,
  input: MemoryPrivacyInput,
): Promise<ActionResult<MemoryAccessData>> {
  const api = await requireAuthenticatedApi()
  const result = await attempt(() =>
    api.PUT('/api/v1/memories/{memoryId}/access', {
      params: { path: { memoryId } },
      body: input,
    }),
  )
  if (result === null || result.data === undefined) {
    if (result !== null) {
      redirectOnAuthError(result.response.status, result.error)
    }
    return failure(appCopy.errors.unexpected)
  }
  revalidatePath(routes.memories)
  revalidatePath(routes.folderDetail(folderId))
  revalidatePath(routes.memoryDetail(memoryId))
  revalidatePath(routes.memoryPhotos(memoryId))
  return success(result.data)
}

export async function getLinkedContactsCountAction(): Promise<ActionResult<number>> {
  const api = await requireAuthenticatedApi()
  const result = await attempt(() =>
    api.GET('/api/v1/persons', {
      params: { query: { limit: 1 } },
    }),
  )
  if (result === null || result.data === undefined) {
    if (result !== null) {
      redirectOnAuthError(result.response.status, result.error)
    }
    return failure(appCopy.errors.unexpected)
  }
  return success(result.data.summary.linked)
}

export async function searchShareTargetsAction(
  query: string,
): Promise<ActionResult<ShareCandidate[]>> {
  const api = await requireAuthenticatedApi()
  const trimmed = query.trim().toLowerCase()
  const loaded = await attempt(() =>
    Promise.all([
      api.GET('/api/v1/persons', {
        params: {
          query: {
            ...(trimmed !== '' ? { q: trimmed } : {}),
            limit: 15,
          },
        },
      }),
      api.GET('/api/v1/tags'),
    ]),
  )
  if (loaded === null) {
    return failure(appCopy.errors.unexpected)
  }
  const [personsRes, tagsRes] = loaded
  if (personsRes.data === undefined) {
    redirectOnAuthError(personsRes.response.status, personsRes.error)
    return failure(appCopy.errors.unexpected)
  }
  if (tagsRes.data === undefined) {
    redirectOnAuthError(tagsRes.response.status, tagsRes.error)
    return failure(appCopy.errors.unexpected)
  }

  const matchedTags: ShareCandidate[] = tagsRes.data.items
    .filter((tag) => trimmed === '' || tag.name.toLowerCase().includes(trimmed))
    .slice(0, 8)
    .map((tag) => ({
      type: 'tag',
      id: tag.id,
      name: tag.name,
      personCount: tag.personCount,
      linkedCount: tag.personCount,
    }))

  const matchedPersons: ShareCandidate[] = personsRes.data.items.map((person) => ({
    type: 'person',
    id: person.id,
    displayName: person.displayName,
    avatarUrl: person.avatarUrl,
    linked: person.linkedUser !== null,
  }))

  return success([...matchedPersons, ...matchedTags])
}

export async function listSharedGroupsPageAction(
  cursor: string,
): Promise<ActionResult<SharedGroupsData>> {
  const api = await requireAuthenticatedApi()
  const result = await attempt(() =>
    api.GET('/api/v1/shared', {
      params: { query: { cursor, limit: 10 } },
    }),
  )
  if (result === null || result.data === undefined) {
    if (result !== null) {
      redirectOnAuthError(result.response.status, result.error)
    }
    return failure(memoriesCopy.toasts.loadMoreFailed)
  }
  return success(result.data)
}

export async function listSharedByOwnerPageAction(
  ownerUserId: string,
  cursor: string,
): Promise<ActionResult<SharedByOwnerData>> {
  const api = await requireAuthenticatedApi()
  const result = await attempt(() =>
    api.GET('/api/v1/shared/{ownerUserId}', {
      params: { path: { ownerUserId }, query: { cursor, limit: 20 } },
    }),
  )
  if (result === null || result.data === undefined) {
    if (result !== null) {
      redirectOnAuthError(result.response.status, result.error)
    }
    return failure(memoriesCopy.toasts.loadMoreFailed)
  }
  return success(result.data)
}

export async function listTimelinePageAction(input: {
  year?: number
  folderId?: string
  cursor: string
}): Promise<ActionResult<MemoriesListData>> {
  const api = await requireAuthenticatedApi()
  const result = await attempt(() =>
    api.GET('/api/v1/memories', {
      params: {
        query: {
          sort: 'happened',
          ...(input.year !== undefined ? { year: input.year } : {}),
          ...(input.folderId !== undefined ? { folderId: input.folderId } : {}),
          cursor: input.cursor,
          limit: 20,
        },
      },
    }),
  )
  if (result === null || result.data === undefined) {
    if (result !== null) {
      redirectOnAuthError(result.response.status, result.error)
    }
    return failure(memoriesCopy.toasts.loadMoreFailed)
  }
  return success(result.data)
}

export async function searchMemoriesAction(input: {
  query: string
  scope: SearchScope
  cursor?: string
}): Promise<ActionResult<SearchResponseData>> {
  const api = await requireAuthenticatedApi()
  const result = await attempt(() =>
    api.GET('/api/v1/search', {
      params: {
        query: {
          q: input.query,
          scope: input.scope,
          limit: 20,
          ...(input.cursor !== undefined ? { cursor: input.cursor } : {}),
        },
      },
    }),
  )
  if (result === null || result.data === undefined) {
    if (result !== null) {
      redirectOnAuthError(result.response.status, result.error)
    }
    return failure(memoriesCopy.search.errorDescription)
  }
  return success(result.data)
}
