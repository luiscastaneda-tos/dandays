'use client'

import { useRouter } from 'next/navigation'
import { useState } from 'react'
import { ConfirmDialog } from '@/components/molecules/ConfirmDialog'
import { routes } from '@/lib/routes'
import { MediaUploadPanel } from '@/features/memories/components/MediaUploadPanel'
import { memoriesCopy } from '@/features/memories/copy'
import type { MediaUploadQueue } from '@/features/memories/hooks/useMediaUploadQueue'
import type { MemoryDetail } from '@/features/memories/types'

type ComposerUploadStageProps = {
  memory: MemoryDetail
  queue: MediaUploadQueue
  onClose: () => void
}

export function ComposerUploadStage({ memory, queue, onClose }: ComposerUploadStageProps) {
  const router = useRouter()
  const { upload } = memoriesCopy
  const [confirmCancel, setConfirmCancel] = useState(false)

  function navigateToMemory() {
    onClose()
    router.push(routes.memoryDetail(memory.id))
  }

  function handleContinueLater() {
    if (queue.hasPending) {
      setConfirmCancel(true)
      return
    }
    navigateToMemory()
  }

  async function handleConfirmCancel() {
    await queue.cancelPending()
    setConfirmCancel(false)
    navigateToMemory()
  }

  return (
    <>
      <MediaUploadPanel
        state={queue.state}
        counts={queue.counts}
        hasPending={queue.hasPending}
        primaryActionLabel={upload.viewMemory}
        onCommentChange={queue.setComment}
        onRetryItem={(localId) => void queue.retryItem(localId)}
        onContinueLater={handleContinueLater}
        onPrimaryAction={handleContinueLater}
      />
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
