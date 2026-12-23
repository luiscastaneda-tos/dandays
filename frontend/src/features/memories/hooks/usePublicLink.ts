'use client'

import { useCallback, useEffect, useReducer } from 'react'
import QRCode from 'qrcode'
import { callServerAction } from '@/lib/action-result'
import {
  disableMemoryPublicLinkAction,
  enableMemoryPublicLinkAction,
  getMemoryPublicLinkAction,
  rotateMemoryPublicLinkAction,
} from '@/features/memories/actions'
import { memoriesCopy } from '@/features/memories/copy'
import {
  INITIAL_PUBLIC_LINK_STATE,
  publicLinkReducer,
  type PublicLinkPendingAction,
} from '@/features/memories/hooks/publicLink.reducer'
import type { MemoryPublicLink } from '@/features/memories/types'
import { useToast } from '@/providers/ToastProvider'

export type PublicLinkMutationKind = Exclude<PublicLinkPendingAction, null>

type UsePublicLinkOptions = {
  open: boolean
  memoryId: string
  canShare: boolean
  onMutated?: () => void
}

export function usePublicLink({ open, memoryId, canShare, onMutated }: UsePublicLinkOptions) {
  const toast = useToast()
  const [state, dispatch] = useReducer(publicLinkReducer, INITIAL_PUBLIC_LINK_STATE)
  const { publicLink } = memoriesCopy.share

  const fetchLink = useCallback(
    async (isCancelled?: () => boolean) => {
      dispatch({ type: 'load_start' })
      const res = await callServerAction(
        () => getMemoryPublicLinkAction(memoryId),
        publicLink.loadError,
      )
      if (isCancelled?.() === true) {
        return
      }
      if (!res.ok) {
        dispatch({ type: 'load_error', message: res.error.message })
        return
      }
      dispatch({ type: 'load_success', link: res.data })
    },
    [memoryId, publicLink.loadError],
  )

  useEffect(() => {
    if (!open || !canShare) {
      return
    }
    let cancelled = false
    void fetchLink(() => cancelled)
    return () => {
      cancelled = true
    }
  }, [canShare, fetchLink, open])

  const activeUrl = state.link?.url ?? null

  useEffect(() => {
    if (activeUrl === null) {
      return
    }
    let cancelled = false
    void QRCode.toDataURL(activeUrl, {
      width: 440,
      margin: 2,
      color: { dark: '#2c2233', light: '#ffffff' },
    })
      .then((dataUrl) => {
        if (!cancelled) {
          dispatch({ type: 'set_qr_data_url', url: dataUrl })
        }
      })
      .catch(() => {
        if (!cancelled) {
          dispatch({ type: 'set_qr_data_url', url: null })
        }
      })
    return () => {
      cancelled = true
    }
  }, [activeUrl])

  const runMutation = useCallback(
    async (kind: PublicLinkMutationKind) => {
      dispatch({ type: 'action_start', action: kind })
      const res = await callServerAction<MemoryPublicLink | null>(
        () =>
          kind === 'enable'
            ? enableMemoryPublicLinkAction(memoryId)
            : kind === 'rotate'
              ? rotateMemoryPublicLinkAction(memoryId)
              : disableMemoryPublicLinkAction(memoryId),
        publicLink.updateError,
      )
      if (!res.ok) {
        dispatch({ type: 'action_error' })
        toast.error(publicLink.updateError)
        return
      }
      if (kind === 'disable' || res.data === null) {
        dispatch({ type: 'disable_success' })
        toast.success(publicLink.disabledToast)
        onMutated?.()
        return
      }
      dispatch({
        type: kind === 'enable' ? 'enable_success' : 'rotate_success',
        link: res.data,
      })
      toast.success(kind === 'enable' ? publicLink.enabledToast : publicLink.rotatedToast)
      onMutated?.()
    },
    [
      memoryId,
      onMutated,
      publicLink.disabledToast,
      publicLink.enabledToast,
      publicLink.rotatedToast,
      publicLink.updateError,
      toast,
    ],
  )

  return {
    state,
    dispatch,
    reload: () => fetchLink(),
    runMutation,
  }
}
