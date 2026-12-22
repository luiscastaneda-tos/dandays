'use client'

import { useRef, useState } from 'react'
import { Button } from '@/components/atoms/Button'
import { UploadIcon } from '@/components/atoms/icons'
import { ConfirmDialog } from '@/components/molecules/ConfirmDialog'
import { Modal } from '@/components/molecules/Modal'
import { MediaUploadPanel } from '@/features/memories/components/MediaUploadPanel'
import { memoriesCopy } from '@/features/memories/copy'
import { useMediaUploadQueue } from '@/features/memories/hooks/useMediaUploadQueue'
import { MEDIA_FILE_INPUT_ACCEPT } from '@/features/memories/media-validation'

type MediaUploadModalProps = {
  open: boolean
  memoryId: string
  folderId: string
  memoryTitle: string
  onClose: () => void
  onUploaded: () => void
}

export function MediaUploadModal({
  open,
  memoryId,
  folderId,
  memoryTitle,
  onClose,
  onUploaded,
}: MediaUploadModalProps) {
  const { upload } = memoriesCopy
  const inputRef = useRef<HTMLInputElement | null>(null)
  const [confirmCancel, setConfirmCancel] = useState(false)

  const queue = useMediaUploadQueue({
    memoryId,
    folderId,
    onAllFinished: onUploaded,
  })

  function handleRequestClose() {
    if (queue.hasPending) {
      setConfirmCancel(true)
      return
    }
    queue.reset()
    onClose()
  }

  async function handleConfirmCancel() {
    setConfirmCancel(false)
    await queue.cancelPending()
    onUploaded()
    onClose()
  }

  function handlePickFiles(fileList: FileList | null) {
    if (fileList === null || fileList.length === 0) {
      return
    }
    void queue.startBatch(Array.from(fileList))
  }

  const isUploadingView = queue.state.phase !== 'idle'

  return (
    <>
      <Modal
        open={open}
        title={isUploadingView ? upload.title(memoryTitle) : upload.addFilesTitle}
        closeLabel={upload.close}
        onClose={handleRequestClose}
        busy={queue.state.cancelling}
        size="md"
      >
        {isUploadingView ? (
          <MediaUploadPanel
            state={queue.state}
            counts={queue.counts}
            hasPending={queue.hasPending}
            primaryActionLabel={upload.doneAction}
            onCommentChange={queue.setComment}
            onRetryItem={(localId) => void queue.retryItem(localId)}
            onContinueLater={handleRequestClose}
            onPrimaryAction={handleRequestClose}
          />
        ) : (
          <div className="flex flex-col items-center gap-4 rounded-2xl border border-dashed border-line bg-canvas/60 px-6 py-10 text-center">
            <div className="flex size-12 items-center justify-center rounded-2xl bg-primary-soft text-primary">
              <UploadIcon size={22} />
            </div>
            <div className="flex flex-col gap-1">
              <p className="m-0 text-sm font-medium text-ink">{upload.dropHint}</p>
              <p className="m-0 text-xs text-muted">{upload.limitsHint}</p>
            </div>
            <input
              ref={inputRef}
              type="file"
              multiple
              accept={MEDIA_FILE_INPUT_ACCEPT}
              className="sr-only"
              onChange={(event) => {
                handlePickFiles(event.target.files)
                event.target.value = ''
              }}
            />
            <Button size="sm" onClick={() => inputRef.current?.click()}>
              {upload.pickFiles}
            </Button>
          </div>
        )}
      </Modal>

      <ConfirmDialog
        open={confirmCancel}
        title={upload.cancelTitle}
        description={upload.cancelDescription}
        confirmLabel={upload.cancelConfirm}
        cancelLabel={upload.cancelKeep}
        closeLabel={upload.close}
        pending={queue.state.cancelling}
        onConfirm={() => void handleConfirmCancel()}
        onClose={() => setConfirmCancel(false)}
      />
    </>
  )
}
