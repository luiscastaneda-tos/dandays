'use client'

import Image from 'next/image'
import { useEffect, useReducer, useRef } from 'react'
import { Button } from '@/components/atoms/Button'
import { CheckIcon, UploadIcon } from '@/components/atoms/icons'
import { UnstyledButton } from '@/components/atoms/UnstyledButton'
import { InlineAlert } from '@/components/molecules/InlineAlert'
import { Modal } from '@/components/molecules/Modal'
import {
  listFolderCoverOptionsAction,
  requestFolderCoverUploadUrlAction,
  setFolderCoverAction,
} from '@/features/memories/actions'
import { CoverArt } from '@/features/memories/components/CoverArt'
import { memoriesCopy } from '@/features/memories/copy'
import {
  COVER_IMAGE_INPUT_ACCEPT,
  uploadIndependentCoverImage,
} from '@/features/memories/cover-upload'
import {
  createInitialCoverPickerState,
  folderCoverPickerReducer,
} from '@/features/memories/hooks/folderCoverPicker.reducer'
import type { CoverMedia } from '@/features/memories/types'
import { useToast } from '@/providers/ToastProvider'

type FolderCoverModalProps = {
  open: boolean
  folderId: string
  folderName: string
  currentCover: CoverMedia | null
  onClose: () => void
  onUpdated: () => void
}

export function FolderCoverModal({
  open,
  folderId,
  folderName,
  currentCover,
  onClose,
  onUpdated,
}: FolderCoverModalProps) {
  const toast = useToast()
  const { folderDialogs, toasts } = memoriesCopy
  const fileInputRef = useRef<HTMLInputElement | null>(null)
  const initialSelected =
    currentCover !== null && !currentCover.isAuto ? currentCover.mediaId : null

  const [state, dispatch] = useReducer(
    folderCoverPickerReducer,
    initialSelected,
    createInitialCoverPickerState,
  )

  useEffect(() => {
    if (!open) {
      return
    }
    let cancelled = false
    dispatch({ type: 'load_start' })
    void listFolderCoverOptionsAction(folderId).then((res) => {
      if (cancelled) {
        return
      }
      if (!res.ok) {
        dispatch({ type: 'load_error', message: res.error.message })
        return
      }
      dispatch({
        type: 'load_success',
        items: res.data.items,
        nextCursor: res.data.nextCursor,
      })
    })
    return () => {
      cancelled = true
    }
  }, [folderId, open])

  async function handleLoadMore() {
    if (state.nextCursor === null || state.loadingMore) {
      return
    }
    dispatch({ type: 'load_more_start' })
    const res = await listFolderCoverOptionsAction(folderId, state.nextCursor)
    if (!res.ok) {
      dispatch({ type: 'load_more_error', message: res.error.message })
      return
    }
    dispatch({
      type: 'load_more_success',
      items: res.data.items,
      nextCursor: res.data.nextCursor,
    })
  }

  async function saveCover(mediaId: string | null) {
    dispatch({ type: 'save_start' })
    const res = await setFolderCoverAction(folderId, { mediaId })
    if (!res.ok) {
      dispatch({ type: 'save_error', message: res.error.message })
      return
    }
    dispatch({ type: 'save_done' })
    toast.success(mediaId === null ? toasts.coverRemoved : toasts.coverUpdated)
    onUpdated()
    onClose()
  }

  async function handleUploadCoverFile(fileList: FileList | null) {
    const file = fileList?.[0]
    if (file === undefined) {
      return
    }
    dispatch({ type: 'save_start' })
    const outcome = await uploadIndependentCoverImage({
      file,
      requestUploadUrl: (input) => requestFolderCoverUploadUrlAction(folderId, input),
      saveCover: (storageKey) => setFolderCoverAction(folderId, { storageKey }),
    })
    if (!outcome.ok) {
      dispatch({ type: 'save_error', message: outcome.message })
      return
    }
    dispatch({ type: 'save_done' })
    toast.success(toasts.coverUpdated)
    onUpdated()
    onClose()
  }

  const selectedOption =
    state.selectedMediaId === null
      ? null
      : (state.items.find((item) => item.mediaId === state.selectedMediaId) ?? null)
  const previewUrl =
    selectedOption?.url ??
    (state.selectedMediaId !== null && state.selectedMediaId === currentCover?.mediaId
      ? currentCover.url
      : state.selectedMediaId === null && currentCover !== null && !currentCover.isAuto
        ? currentCover.url
        : null)

  return (
    <Modal
      open={open}
      title={folderDialogs.coverTitle(folderName)}
      closeLabel={folderDialogs.close}
      onClose={onClose}
      busy={state.saving}
      size="lg"
    >
      <div className="flex flex-col gap-4">
        <CoverArt
          src={previewUrl}
          alt={folderName}
          seed={folderId}
          className="aspect-[16/7] w-full rounded-2xl border border-line-soft"
        />

        <p className="m-0 text-xs text-muted">{folderDialogs.coverAutoNote}</p>

        {state.error !== null ? <InlineAlert>{state.error}</InlineAlert> : null}

        {state.loadingInitial ? (
          <div className="grid grid-cols-3 gap-2.5 sm:grid-cols-4">
            {Array.from({ length: 8 }, (_, index) => (
              <div key={index} className="aspect-square animate-pulse rounded-xl bg-line-soft" />
            ))}
          </div>
        ) : state.items.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-line bg-canvas/60 px-4 py-8 text-center text-sm text-muted">
            {folderDialogs.coverEmpty}
          </div>
        ) : (
          <div className="flex flex-col gap-3">
            <div className="grid max-h-[260px] grid-cols-3 gap-2.5 overflow-y-auto pr-1 sm:grid-cols-4">
              {state.items.map((option) => {
                const selected = state.selectedMediaId === option.mediaId
                return (
                  <UnstyledButton
                    key={option.mediaId}
                    aria-pressed={selected}
                    aria-label={option.memoryTitle}
                    onClick={() => dispatch({ type: 'select', mediaId: option.mediaId })}
                    className={`relative aspect-square overflow-hidden rounded-xl border-2 bg-canvas transition-all ${
                      selected
                        ? 'border-primary ring-2 ring-primary/25'
                        : 'border-transparent hover:border-line'
                    }`}
                  >
                    {option.url !== null ? (
                      <Image
                        src={option.url}
                        alt={option.memoryTitle}
                        fill
                        unoptimized
                        className="object-cover"
                      />
                    ) : null}
                    {selected ? (
                      <span
                        aria-label={folderDialogs.coverSelectedBadge}
                        className="absolute top-1.5 right-1.5 inline-flex size-6 items-center justify-center rounded-full bg-primary text-on-primary shadow"
                      >
                        <CheckIcon size={14} />
                      </span>
                    ) : null}
                  </UnstyledButton>
                )
              })}
            </div>

            {state.nextCursor !== null ? (
              <div className="flex justify-center">
                <Button
                  variant="ghost"
                  size="sm"
                  loading={state.loadingMore}
                  onClick={() => void handleLoadMore()}
                >
                  {folderDialogs.coverLoadMore}
                </Button>
              </div>
            ) : null}
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-2.5 pt-2">
          <div className="flex flex-wrap items-center gap-2">
            <input
              ref={fileInputRef}
              type="file"
              accept={COVER_IMAGE_INPUT_ACCEPT}
              className="sr-only"
              onChange={(event) => {
                void handleUploadCoverFile(event.target.files)
                event.target.value = ''
              }}
            />
            <Button
              variant="secondary"
              size="sm"
              disabled={state.saving}
              onClick={() => fileInputRef.current?.click()}
            >
              <UploadIcon size={15} />
              {folderDialogs.coverUploadOther}
            </Button>
            <Button
              variant="ghost"
              size="sm"
              disabled={state.saving || (currentCover === null && state.selectedMediaId === null)}
              onClick={() => void saveCover(null)}
            >
              {folderDialogs.coverRemove}
            </Button>
          </div>
          <div className="flex gap-2">
            <Button variant="secondary" size="sm" onClick={onClose} disabled={state.saving}>
              {folderDialogs.cancel}
            </Button>
            <Button
              size="sm"
              loading={state.saving}
              disabled={state.selectedMediaId === null}
              onClick={() => void saveCover(state.selectedMediaId)}
            >
              {folderDialogs.save}
            </Button>
          </div>
        </div>
      </div>
    </Modal>
  )
}
