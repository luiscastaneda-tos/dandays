'use client'

import { useCallback, useReducer, useRef } from 'react'
import { uploadFileToSignedUrl } from '@/lib/supabase/storage'
import {
  completeMediaUploadAction,
  deleteMediaAction,
  requestMediaUploadsAction,
} from '@/features/memories/actions'
import { memoriesCopy } from '@/features/memories/copy'
import {
  INITIAL_UPLOAD_QUEUE_STATE,
  mediaUploadQueueReducer,
  uploadQueueCounts,
  type UploadQueueItem,
} from '@/features/memories/hooks/mediaUploadQueue.reducer'
import {
  MAX_UPLOAD_BATCH_FILES,
  validateMediaFile,
  type MediaKind,
} from '@/features/memories/media-validation'
import { createCommentAction } from '@/features/memories/social-actions'
import type { MediaUploadTicket } from '@/features/memories/types'
import { useToast } from '@/providers/ToastProvider'

const MEMORIES_BUCKET = 'memories'
const MAX_CONCURRENT_UPLOADS = 3

type UploadTarget = {
  memoryId: string
  folderId: string
}

export function useMediaUploadQueue(params: {
  memoryId: string
  folderId: string
  onAllFinished?: () => void
}) {
  const { memoryId, folderId, onAllFinished } = params
  const toast = useToast()
  const [state, dispatch] = useReducer(mediaUploadQueueReducer, INITIAL_UPLOAD_QUEUE_STATE)
  const cancelledRef = useRef(false)
  const commentRef = useRef('')

  const setComment = useCallback((value: string) => {
    commentRef.current = value
    dispatch({ type: 'set_comment', value })
  }, [])

  const submitPendingComment = useCallback(
    async (targetMemoryId: string, mediaId: string) => {
      const trimmed = commentRef.current.trim()
      if (trimmed === '') {
        return
      }
      const commentRes = await createCommentAction(targetMemoryId, {
        body: trimmed,
        mediaId,
      })
      if (!commentRes.ok) {
        toast.error(memoriesCopy.media.uploadCommentFailed)
        return
      }
      commentRef.current = ''
      dispatch({ type: 'set_comment', value: '' })
    },
    [toast],
  )

  const uploadSingle = useCallback(
    async (
      localId: string,
      file: File,
      ticket: MediaUploadTicket,
      target: UploadTarget,
    ): Promise<boolean> => {
      if (cancelledRef.current) {
        return false
      }
      dispatch({ type: 'item_uploading', localId, ticket })
      const uploaded = await uploadFileToSignedUrl(MEMORIES_BUCKET, ticket.path, ticket.token, file)
      if (cancelledRef.current) {
        return false
      }
      if (!uploaded) {
        dispatch({ type: 'item_error', localId, message: memoriesCopy.upload.statusError })
        return false
      }
      const completed = await completeMediaUploadAction(
        ticket.mediaId,
        target.memoryId,
        target.folderId,
      )
      if (cancelledRef.current) {
        return false
      }
      if (!completed.ok) {
        dispatch({ type: 'item_error', localId, message: completed.error.message })
        return false
      }
      dispatch({ type: 'item_done', localId })
      return true
    },
    [],
  )

  const startBatch = useCallback(
    async (files: readonly File[], overrideTarget?: UploadTarget) => {
      const target: UploadTarget = overrideTarget ?? { memoryId, folderId }
      cancelledRef.current = false
      commentRef.current = ''
      const limited = files.slice(0, MAX_UPLOAD_BATCH_FILES)
      const batchError =
        files.length > MAX_UPLOAD_BATCH_FILES ? memoriesCopy.upload.validationTooMany : null

      const queueItems: UploadQueueItem[] = limited.map((file, index) => {
        const outcome = validateMediaFile(file)
        const localId = `${String(Date.now())}-${String(index)}`
        if (!outcome.valid) {
          return {
            localId,
            file,
            name: file.name,
            sizeBytes: file.size,
            kind: null,
            mimeType: file.type,
            status: 'invalid',
            error: outcome.reason,
            ticket: null,
          }
        }
        return {
          localId,
          file,
          name: file.name,
          sizeBytes: outcome.sizeBytes,
          kind: outcome.kind,
          mimeType: outcome.mimeType,
          status: 'waiting',
          error: null,
          ticket: null,
        }
      })

      dispatch({ type: 'start_batch', items: queueItems, batchError })

      const validItems = queueItems.filter(
        (item): item is UploadQueueItem & { kind: MediaKind } =>
          item.status === 'waiting' && item.kind !== null,
      )
      if (validItems.length === 0) {
        return
      }

      const ticketRes = await requestMediaUploadsAction(
        target.memoryId,
        validItems.map((item) => ({
          kind: item.kind,
          mimeType: item.mimeType,
          sizeBytes: item.sizeBytes,
        })),
      )

      if (cancelledRef.current) {
        return
      }
      if (!ticketRes.ok) {
        if (ticketRes.code === 'PLAN_LIMIT_REACHED') {
          dispatch({
            type: 'quota_exceeded',
            usedBytes: ticketRes.usedBytes,
            limitBytes: ticketRes.limitBytes,
          })
          return
        }
        dispatch({ type: 'request_failed', message: ticketRes.message })
        return
      }

      const assignments = new Map<string, MediaUploadTicket>()
      const tasks: { item: UploadQueueItem & { kind: MediaKind }; ticket: MediaUploadTicket }[] = []
      for (let index = 0; index < validItems.length; index += 1) {
        const item = validItems[index]
        const ticket = ticketRes.data.items[index]
        if (item !== undefined && ticket !== undefined) {
          assignments.set(item.localId, ticket)
          tasks.push({ item, ticket })
        }
      }
      dispatch({ type: 'assign_tickets', assignments })

      let cursor = 0
      const confirmedMediaIds: (string | null)[] = new Array(tasks.length).fill(null)
      async function runWorker() {
        while (!cancelledRef.current) {
          const nextIndex = cursor
          cursor += 1
          const nextTask = tasks[nextIndex]
          if (nextTask === undefined) {
            return
          }
          const ok = await uploadSingle(
            nextTask.item.localId,
            nextTask.item.file,
            nextTask.ticket,
            target,
          )
          if (ok) {
            confirmedMediaIds[nextIndex] = nextTask.ticket.mediaId
          }
        }
      }

      const workerCount = Math.min(MAX_CONCURRENT_UPLOADS, tasks.length)
      await Promise.all(Array.from({ length: workerCount }, () => runWorker()))
      if (!cancelledRef.current) {
        const firstMediaId = confirmedMediaIds.find((id): id is string => id !== null) ?? null
        if (firstMediaId !== null) {
          await submitPendingComment(target.memoryId, firstMediaId)
        }
        onAllFinished?.()
      }
    },
    [folderId, memoryId, onAllFinished, submitPendingComment, uploadSingle],
  )

  const retryItem = useCallback(
    async (localId: string) => {
      const target = state.items.find((item) => item.localId === localId)
      if (target === undefined || target.kind === null) {
        return
      }
      const uploadTarget: UploadTarget = { memoryId, folderId }
      cancelledRef.current = false
      let activeTicket = target.ticket
      if (activeTicket !== null) {
        const ok = await uploadSingle(target.localId, target.file, activeTicket, uploadTarget)
        if (ok) {
          await submitPendingComment(memoryId, activeTicket.mediaId)
          onAllFinished?.()
          return
        }
      }

      const fresh = await requestMediaUploadsAction(memoryId, [
        { kind: target.kind, mimeType: target.mimeType, sizeBytes: target.sizeBytes },
      ])
      if (!fresh.ok) {
        if (fresh.code === 'PLAN_LIMIT_REACHED') {
          dispatch({
            type: 'quota_exceeded',
            usedBytes: fresh.usedBytes,
            limitBytes: fresh.limitBytes,
          })
          return
        }
        dispatch({ type: 'item_error', localId, message: fresh.message })
        return
      }

      activeTicket = fresh.data.items[0] ?? null
      if (activeTicket === null) {
        dispatch({ type: 'item_error', localId, message: memoriesCopy.upload.statusError })
        return
      }
      const ok = await uploadSingle(target.localId, target.file, activeTicket, uploadTarget)
      if (ok) {
        await submitPendingComment(memoryId, activeTicket.mediaId)
        onAllFinished?.()
      }
    },
    [folderId, memoryId, onAllFinished, state.items, submitPendingComment, uploadSingle],
  )

  const cancelPending = useCallback(async () => {
    cancelledRef.current = true
    dispatch({ type: 'cancel_start' })
    const pendingWithTicket = state.items.filter(
      (item) => item.status !== 'done' && item.ticket !== null,
    )
    await Promise.all(
      pendingWithTicket.map((item) =>
        item.ticket === null
          ? Promise.resolve()
          : deleteMediaAction(item.ticket.mediaId, memoryId, folderId),
      ),
    )
    commentRef.current = ''
    dispatch({ type: 'reset' })
  }, [folderId, memoryId, state.items])

  const counts = uploadQueueCounts(state.items)
  const hasPending = state.phase === 'requesting' || counts.pending > 0

  return {
    state,
    counts,
    hasPending,
    setComment,
    startBatch,
    retryItem,
    cancelPending,
    reset: () => {
      commentRef.current = ''
      dispatch({ type: 'reset' })
    },
  }
}

export type MediaUploadQueue = ReturnType<typeof useMediaUploadQueue>
