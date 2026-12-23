'use server'

import { revalidatePath } from 'next/cache'
import { z } from 'zod'
import { failure, success, type ActionResult } from '@/lib/action-result'
import { appCopy } from '@/lib/app-copy'
import { redirectOnAuthError, requireAuthenticatedApi } from '@/lib/api/auth-guard'
import { readApiError } from '@/lib/api/errors'
import { attempt } from '@/lib/attempt'
import type { EmotionSlug } from '@/lib/emotions'
import { routes } from '@/lib/routes'
import {
  readFolderNotEmptyDetails,
  readPlanLimitDetails,
  toMemoryFieldErrors,
} from '@/features/memories/action-helpers'
import { memoriesCopy } from '@/features/memories/copy'
import type { MediaKind } from '@/features/memories/media-validation'
import {
  createMemoryInputSchema,
  folderNameSchema,
  updateMemoryInputSchema,
} from '@/features/memories/schemas'
import type {
  FolderCoverOptionsData,
  FolderDetail,
  FolderSummary,
  MediaCompleteResponse,
  MediaListData,
  MediaUploadBatchResponse,
  MemoriesListData,
  MemoryDetail,
  MemoryPrivacyInput,
  MemoryPublicLink,
  MemorySort,
  OnThisDayData,
  PersonChoice,
} from '@/features/memories/types'

const { validation, toasts } = memoriesCopy

function revalidateFolderPaths(folderId?: string | null, parentId?: string | null) {
  revalidatePath(routes.memories)
  if (folderId !== undefined && folderId !== null) {
    revalidatePath(routes.folderDetail(folderId))
  }
  if (parentId !== undefined && parentId !== null) {
    revalidatePath(routes.folderDetail(parentId))
  }
}

export async function createFolderAction(input: {
  name: string
  parentId: string | null
}): Promise<ActionResult<FolderSummary>> {
  const parsed = folderNameSchema.safeParse(input.name)
  if (!parsed.success) {
    const message = parsed.error.issues[0]?.message ?? validation.folderNameRequired
    return failure(appCopy.validation.checkFields, { name: [message] })
  }

  const api = await requireAuthenticatedApi()
  const result = await attempt(() =>
    api.POST('/api/v1/folders', {
      body: { name: parsed.data, parentId: input.parentId },
    }),
  )
  if (result === null) {
    return failure(appCopy.errors.unexpected)
  }
  if (result.data === undefined) {
    redirectOnAuthError(result.response.status, result.error)
    const apiError = readApiError(result.error)
    if (apiError.code === 'FOLDER_TOO_DEEP') {
      return failure(validation.folderTooDeep, { parentId: [validation.folderTooDeep] })
    }
    if (apiError.code === 'NOT_FOUND') {
      return failure(validation.folderMissing, { parentId: [validation.folderMissing] })
    }
    if (apiError.code === 'VALIDATION_ERROR') {
      const fields = toMemoryFieldErrors(apiError.invalidFields)
      return fields === undefined
        ? failure(appCopy.errors.unexpected)
        : failure(appCopy.validation.checkFields, fields)
    }
    return failure(appCopy.errors.unexpected)
  }

  revalidateFolderPaths(result.data.id, input.parentId)
  return success(result.data)
}

export async function updateFolderAction(
  folderId: string,
  input: { name?: string; parentId?: string | null },
  previousParentId?: string | null,
): Promise<ActionResult<FolderSummary>> {
  const body: { name?: string; parentId?: string | null } = {}
  if (input.name !== undefined) {
    const parsed = folderNameSchema.safeParse(input.name)
    if (!parsed.success) {
      const message = parsed.error.issues[0]?.message ?? validation.folderNameRequired
      return failure(appCopy.validation.checkFields, { name: [message] })
    }
    body.name = parsed.data
  }
  if (input.parentId !== undefined) {
    body.parentId = input.parentId
  }

  const api = await requireAuthenticatedApi()
  const result = await attempt(() =>
    api.PATCH('/api/v1/folders/{folderId}', {
      params: { path: { folderId } },
      body,
    }),
  )
  if (result === null) {
    return failure(appCopy.errors.unexpected)
  }
  if (result.data === undefined) {
    redirectOnAuthError(result.response.status, result.error)
    const apiError = readApiError(result.error)
    if (apiError.code === 'INVALID_FOLDER_MOVE') {
      return failure(validation.invalidFolderMove, { parentId: [validation.invalidFolderMove] })
    }
    if (apiError.code === 'FOLDER_TOO_DEEP') {
      return failure(validation.folderTooDeep, { parentId: [validation.folderTooDeep] })
    }
    if (apiError.code === 'NOT_FOUND') {
      return failure(validation.folderMissing)
    }
    if (apiError.code === 'VALIDATION_ERROR') {
      const fields = toMemoryFieldErrors(apiError.invalidFields)
      return fields === undefined
        ? failure(appCopy.errors.unexpected)
        : failure(appCopy.validation.checkFields, fields)
    }
    return failure(appCopy.errors.unexpected)
  }

  revalidateFolderPaths(folderId, previousParentId)
  revalidateFolderPaths(null, input.parentId)
  return success(result.data)
}

export type DeleteFolderActionResult =
  | { ok: true }
  | { ok: false; code: 'FOLDER_NOT_EMPTY'; childFolderCount: number; memoryCount: number }
  | { ok: false; code: 'OTHER'; message: string }

export async function deleteFolderAction(
  folderId: string,
  parentId?: string | null,
): Promise<DeleteFolderActionResult> {
  const api = await requireAuthenticatedApi()
  const result = await attempt(() =>
    api.DELETE('/api/v1/folders/{folderId}', {
      params: { path: { folderId } },
    }),
  )
  if (result === null) {
    return { ok: false, code: 'OTHER', message: appCopy.errors.unexpected }
  }
  if (!result.response.ok) {
    redirectOnAuthError(result.response.status, result.error)
    const apiError = readApiError(result.error)
    if (apiError.code === 'FOLDER_NOT_EMPTY') {
      const counts = readFolderNotEmptyDetails(result.error)
      return {
        ok: false,
        code: 'FOLDER_NOT_EMPTY',
        childFolderCount: counts?.childFolderCount ?? 0,
        memoryCount: counts?.memoryCount ?? 0,
      }
    }
    return { ok: false, code: 'OTHER', message: appCopy.errors.unexpected }
  }

  revalidateFolderPaths(folderId, parentId)
  return { ok: true }
}

export async function listFolderCoverOptionsAction(
  folderId: string,
  cursor?: string,
): Promise<ActionResult<FolderCoverOptionsData>> {
  const api = await requireAuthenticatedApi()
  const result = await attempt(() =>
    api.GET('/api/v1/folders/{folderId}/cover-options', {
      params: {
        path: { folderId },
        query: { ...(cursor !== undefined ? { cursor } : {}), limit: 24 },
      },
    }),
  )
  if (result === null || result.data === undefined) {
    if (result !== null) {
      redirectOnAuthError(result.response.status, result.error)
    }
    return failure(toasts.loadMoreFailed)
  }
  return success(result.data)
}

function handleCoverUploadUrlResult<T>(
  result: { data?: T; response: Response; error?: unknown } | null,
): ActionResult<T> {
  if (result === null) {
    return failure(toasts.uploadFailed)
  }
  if (result.data === undefined) {
    redirectOnAuthError(result.response.status, result.error)
    const apiError = readApiError(result.error)
    if (apiError.code === 'MEDIA_TYPE_NOT_ALLOWED') {
      return failure(validation.coverTypeNotAllowed)
    }
    if (apiError.code === 'FILE_TOO_LARGE' || apiError.code === 'PAYLOAD_TOO_LARGE') {
      return failure(validation.coverFileTooLarge)
    }
    return failure(toasts.uploadFailed)
  }
  return success(result.data)
}

export async function requestFolderCoverUploadUrlAction(
  folderId: string,
  input: { contentType: string; sizeBytes: number },
): Promise<ActionResult<{ uploadUrl: string; storageKey: string }>> {
  const api = await requireAuthenticatedApi()
  const result = await attempt(() =>
    api.POST('/api/v1/folders/{folderId}/cover/upload-url', {
      params: { path: { folderId } },
      body: input,
    }),
  )
  return handleCoverUploadUrlResult(result)
}

export async function setFolderCoverAction(
  folderId: string,
  input: { mediaId?: string | null; storageKey?: string | null },
): Promise<ActionResult<FolderDetail['cover']>> {
  const api = await requireAuthenticatedApi()
  const result = await attempt(() =>
    api.PUT('/api/v1/folders/{folderId}/cover', {
      params: { path: { folderId } },
      body: input,
    }),
  )
  if (result === null) {
    return failure(appCopy.errors.unexpected)
  }
  if (result.data === undefined) {
    redirectOnAuthError(result.response.status, result.error)
    const apiError = readApiError(result.error)
    if (apiError.code === 'INVALID_COVER') {
      return failure(validation.invalidCover)
    }
    return failure(appCopy.errors.unexpected)
  }

  revalidateFolderPaths(folderId)
  return success(result.data.cover)
}

export async function listFolderMemoriesPageAction(
  folderId: string,
  sort: MemorySort,
  cursor: string,
): Promise<ActionResult<MemoriesListData>> {
  const api = await requireAuthenticatedApi()
  const result = await attempt(() =>
    api.GET('/api/v1/folders/{folderId}/memories', {
      params: { path: { folderId }, query: { sort, cursor, limit: 24 } },
    }),
  )
  if (result === null || result.data === undefined) {
    if (result !== null) {
      redirectOnAuthError(result.response.status, result.error)
    }
    return failure(toasts.loadMoreFailed)
  }
  return success(result.data)
}

export async function createMemoryAction(input: {
  folderId: string
  title: string
  description: string
  happenedAt: string
  place: string
  emotions: EmotionSlug[]
  mentionPersonIds: string[]
  privacy?: MemoryPrivacyInput
}): Promise<ActionResult<MemoryDetail>> {
  const parsed = createMemoryInputSchema.safeParse(input)
  if (!parsed.success) {
    return failure(appCopy.validation.checkFields, z.flattenError(parsed.error).fieldErrors)
  }

  const api = await requireAuthenticatedApi()
  const result = await attempt(() =>
    api.POST('/api/v1/memories', {
      body: {
        folderId: parsed.data.folderId,
        title: parsed.data.title,
        description: parsed.data.description,
        happenedAt: parsed.data.happenedAt,
        place: parsed.data.place,
        emotions: parsed.data.emotions,
        mentionPersonIds: parsed.data.mentionPersonIds,
        ...(parsed.data.privacy !== undefined ? { privacy: parsed.data.privacy } : {}),
      },
    }),
  )
  if (result === null) {
    return failure(appCopy.errors.unexpected)
  }
  if (result.data === undefined) {
    redirectOnAuthError(result.response.status, result.error)
    const apiError = readApiError(result.error)
    if (apiError.code === 'NOT_FOUND') {
      return failure(validation.folderMissing, { folderId: [validation.folderMissing] })
    }
    if (apiError.code === 'VALIDATION_ERROR') {
      const fields = toMemoryFieldErrors(apiError.invalidFields)
      return fields === undefined
        ? failure(appCopy.errors.unexpected)
        : failure(appCopy.validation.checkFields, fields)
    }
    return failure(appCopy.errors.unexpected)
  }

  revalidateFolderPaths(result.data.folder.id)
  revalidatePath(routes.memoryDetail(result.data.id))
  return success(result.data)
}

export async function updateMemoryAction(
  memoryId: string,
  previousFolderId: string,
  input: {
    folderId: string
    title: string
    description: string
    happenedAt: string
    place: string
    emotions: EmotionSlug[]
    mentionPersonIds: string[]
  },
): Promise<ActionResult<MemoryDetail>> {
  const parsed = updateMemoryInputSchema.safeParse(input)
  if (!parsed.success) {
    return failure(appCopy.validation.checkFields, z.flattenError(parsed.error).fieldErrors)
  }

  const api = await requireAuthenticatedApi()
  const patchRes = await attempt(() =>
    api.PATCH('/api/v1/memories/{memoryId}', {
      params: { path: { memoryId } },
      body: parsed.data,
    }),
  )
  if (patchRes === null) {
    return failure(appCopy.errors.unexpected)
  }
  if (patchRes.data === undefined) {
    redirectOnAuthError(patchRes.response.status, patchRes.error)
    const apiError = readApiError(patchRes.error)
    if (apiError.code === 'NOT_FOUND') {
      return failure(validation.folderMissing, { folderId: [validation.folderMissing] })
    }
    if (apiError.code === 'VALIDATION_ERROR') {
      const fields = toMemoryFieldErrors(apiError.invalidFields)
      return fields === undefined
        ? failure(appCopy.errors.unexpected)
        : failure(appCopy.validation.checkFields, fields)
    }
    return failure(appCopy.errors.unexpected)
  }

  const mentionsRes = await attempt(() =>
    api.PUT('/api/v1/memories/{memoryId}/mentions', {
      params: { path: { memoryId } },
      body: { personIds: input.mentionPersonIds },
    }),
  )
  if (mentionsRes === null || mentionsRes.data === undefined) {
    if (mentionsRes !== null) {
      redirectOnAuthError(mentionsRes.response.status, mentionsRes.error)
    }
    return failure(appCopy.errors.unexpected)
  }

  revalidateFolderPaths(previousFolderId, parsed.data.folderId)
  revalidatePath(routes.memoryDetail(memoryId))
  revalidatePath(routes.memoryPhotos(memoryId))
  return success({
    ...patchRes.data,
    mentions: mentionsRes.data.mentions,
  })
}

export async function deleteMemoryAction(
  memoryId: string,
  folderId: string,
): Promise<ActionResult<null>> {
  const api = await requireAuthenticatedApi()
  const result = await attempt(() =>
    api.DELETE('/api/v1/memories/{memoryId}', {
      params: { path: { memoryId } },
    }),
  )
  if (result === null) {
    return failure(appCopy.errors.unexpected)
  }
  if (!result.response.ok) {
    redirectOnAuthError(result.response.status, result.error)
    return failure(appCopy.errors.unexpected)
  }

  revalidateFolderPaths(folderId)
  revalidatePath(routes.memoryDetail(memoryId))
  revalidatePath(routes.memoryPhotos(memoryId))
  return success(null)
}

export async function requestMemoryCoverUploadUrlAction(
  memoryId: string,
  input: { contentType: string; sizeBytes: number },
): Promise<ActionResult<{ uploadUrl: string; storageKey: string; expiresIn: number }>> {
  const api = await requireAuthenticatedApi()
  const result = await attempt(() =>
    api.POST('/api/v1/memories/{memoryId}/cover/upload-url', {
      params: { path: { memoryId } },
      body: input,
    }),
  )
  return handleCoverUploadUrlResult(result)
}

export async function setMemoryCoverAction(
  memoryId: string,
  folderId: string,
  input: { mediaId?: string | null; storageKey?: string | null },
): Promise<ActionResult<MemoryDetail['cover']>> {
  const api = await requireAuthenticatedApi()
  const result = await attempt(() =>
    api.PUT('/api/v1/memories/{memoryId}/cover', {
      params: { path: { memoryId } },
      body: input,
    }),
  )
  if (result === null) {
    return failure(appCopy.errors.unexpected)
  }
  if (result.data === undefined) {
    redirectOnAuthError(result.response.status, result.error)
    const apiError = readApiError(result.error)
    if (apiError.code === 'INVALID_COVER') {
      return failure(validation.invalidCover)
    }
    return failure(appCopy.errors.unexpected)
  }

  revalidateFolderPaths(folderId)
  revalidatePath(routes.memoryDetail(memoryId))
  revalidatePath(routes.memoryPhotos(memoryId))
  return success(result.data.cover)
}

export type RequestUploadsResult =
  | { ok: true; data: MediaUploadBatchResponse }
  | { ok: false; code: 'PLAN_LIMIT_REACHED'; usedBytes: number; limitBytes: number }
  | { ok: false; code: 'OTHER'; message: string }

export async function requestMediaUploadsAction(
  memoryId: string,
  files: readonly { kind: MediaKind; mimeType: string; sizeBytes: number }[],
): Promise<RequestUploadsResult> {
  const api = await requireAuthenticatedApi()
  const result = await attempt(() =>
    api.POST('/api/v1/memories/{memoryId}/media/uploads', {
      params: { path: { memoryId } },
      body: {
        files: files.map((file) => ({
          kind: file.kind,
          contentType: file.mimeType,
          sizeBytes: file.sizeBytes,
        })),
      },
    }),
  )
  if (result === null) {
    return { ok: false, code: 'OTHER', message: toasts.uploadFailed }
  }
  if (result.data === undefined) {
    redirectOnAuthError(result.response.status, result.error)
    const apiError = readApiError(result.error)
    if (apiError.code === 'PLAN_LIMIT_REACHED') {
      const details = readPlanLimitDetails(result.error)
      return {
        ok: false,
        code: 'PLAN_LIMIT_REACHED',
        usedBytes: details?.usedBytes ?? 0,
        limitBytes: details?.limitBytes ?? 0,
      }
    }
    return { ok: false, code: 'OTHER', message: toasts.uploadFailed }
  }

  return { ok: true, data: result.data }
}

export async function completeMediaUploadAction(
  mediaId: string,
  memoryId: string,
  folderId: string,
): Promise<ActionResult<MediaCompleteResponse>> {
  const api = await requireAuthenticatedApi()
  const result = await attempt(() =>
    api.POST('/api/v1/media/{mediaId}/complete', {
      params: { path: { mediaId } },
    }),
  )
  if (result === null || result.data === undefined) {
    if (result !== null) {
      redirectOnAuthError(result.response.status, result.error)
    }
    return failure(memoriesCopy.upload.statusError)
  }

  revalidateFolderPaths(folderId)
  revalidatePath(routes.memoryDetail(memoryId))
  revalidatePath(routes.memoryPhotos(memoryId))
  return success(result.data)
}

export async function deleteMediaAction(
  mediaId: string,
  memoryId: string,
  folderId?: string,
): Promise<ActionResult<null>> {
  const api = await requireAuthenticatedApi()
  const result = await attempt(() =>
    api.DELETE('/api/v1/media/{mediaId}', {
      params: { path: { mediaId } },
    }),
  )
  if (result === null) {
    return failure(appCopy.errors.unexpected)
  }
  if (!result.response.ok) {
    redirectOnAuthError(result.response.status, result.error)
    return failure(appCopy.errors.unexpected)
  }

  revalidateFolderPaths(folderId)
  revalidatePath(routes.memoryDetail(memoryId))
  revalidatePath(routes.memoryPhotos(memoryId))
  return success(null)
}

export async function listMemoryMediaPageAction(
  memoryId: string,
  cursor: string,
): Promise<ActionResult<MediaListData>> {
  const api = await requireAuthenticatedApi()
  const result = await attempt(() =>
    api.GET('/api/v1/memories/{memoryId}/media', {
      params: { path: { memoryId }, query: { cursor, limit: 50 } },
    }),
  )
  if (result === null || result.data === undefined) {
    if (result !== null) {
      redirectOnAuthError(result.response.status, result.error)
    }
    return failure(toasts.loadMoreFailed)
  }
  return success(result.data)
}

export async function searchMentionPersonsAction(
  query: string,
): Promise<ActionResult<PersonChoice[]>> {
  const api = await requireAuthenticatedApi()
  const trimmed = query.trim()
  const result = await attempt(() =>
    api.GET('/api/v1/persons', {
      params: {
        query: {
          ...(trimmed !== '' ? { q: trimmed } : {}),
          limit: 12,
        },
      },
    }),
  )
  if (result === null || result.data === undefined) {
    if (result !== null) {
      redirectOnAuthError(result.response.status, result.error)
    }
    return failure(appCopy.errors.unexpected)
  }
  return success(
    result.data.items.map((person) => ({
      id: person.id,
      displayName: person.displayName,
      avatarUrl: person.avatarUrl,
    })),
  )
}

const onThisDayInputSchema = z.object({
  date: z.iso.date(),
  excludeId: z.uuid(),
})

export async function showAnotherOnThisDayAction(input: {
  date: string
  excludeId: string
}): Promise<ActionResult<OnThisDayData>> {
  const parsed = onThisDayInputSchema.safeParse(input)
  if (!parsed.success) {
    return failure(memoriesCopy.onThisDay.showAnotherError)
  }
  const api = await requireAuthenticatedApi()
  const result = await attempt(() =>
    api.GET('/api/v1/memories/on-this-day', {
      params: { query: { date: parsed.data.date, exclude: parsed.data.excludeId } },
    }),
  )
  if (result === null || result.data === undefined) {
    if (result !== null) {
      redirectOnAuthError(result.response.status, result.error)
    }
    return failure(memoriesCopy.onThisDay.showAnotherError)
  }
  return success(result.data)
}

export async function getMemoryPublicLinkAction(
  memoryId: string,
): Promise<ActionResult<MemoryPublicLink | null>> {
  const api = await requireAuthenticatedApi()
  const result = await attempt(() =>
    api.GET('/api/v1/memories/{memoryId}/public-link', {
      params: { path: { memoryId } },
    }),
  )
  if (result === null || result.data === undefined) {
    if (result !== null) {
      redirectOnAuthError(result.response.status, result.error)
    }
    return failure(memoriesCopy.share.publicLink.loadError)
  }
  return success(result.data.link)
}

export async function enableMemoryPublicLinkAction(
  memoryId: string,
): Promise<ActionResult<MemoryPublicLink>> {
  const api = await requireAuthenticatedApi()
  const result = await attempt(() =>
    api.PUT('/api/v1/memories/{memoryId}/public-link', {
      params: { path: { memoryId } },
      body: { accessMode: 'view_only' },
    }),
  )
  if (result === null || result.data === undefined || result.data.link === null) {
    if (result !== null) {
      redirectOnAuthError(result.response.status, result.error)
    }
    return failure(memoriesCopy.share.publicLink.updateError)
  }
  return success(result.data.link)
}

export async function rotateMemoryPublicLinkAction(
  memoryId: string,
): Promise<ActionResult<MemoryPublicLink>> {
  const api = await requireAuthenticatedApi()
  const result = await attempt(() =>
    api.POST('/api/v1/memories/{memoryId}/public-link/rotate', {
      params: { path: { memoryId } },
    }),
  )
  if (result === null || result.data === undefined || result.data.link === null) {
    if (result !== null) {
      redirectOnAuthError(result.response.status, result.error)
    }
    return failure(memoriesCopy.share.publicLink.updateError)
  }
  return success(result.data.link)
}

export async function disableMemoryPublicLinkAction(memoryId: string): Promise<ActionResult<null>> {
  const api = await requireAuthenticatedApi()
  const result = await attempt(() =>
    api.DELETE('/api/v1/memories/{memoryId}/public-link', {
      params: { path: { memoryId } },
    }),
  )
  if (result === null) {
    return failure(memoriesCopy.share.publicLink.updateError)
  }
  if (!result.response.ok) {
    redirectOnAuthError(result.response.status, result.error)
    return failure(memoriesCopy.share.publicLink.updateError)
  }
  return success(null)
}
