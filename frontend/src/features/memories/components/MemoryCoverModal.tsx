'use client'

import Image from 'next/image'
import { useState } from 'react'
import { Button } from '@/components/atoms/Button'
import { CheckIcon } from '@/components/atoms/icons'
import { UnstyledButton } from '@/components/atoms/UnstyledButton'
import { InlineAlert } from '@/components/molecules/InlineAlert'
import { Modal } from '@/components/molecules/Modal'
import { setMemoryCoverAction } from '@/features/memories/actions'
import { memoriesCopy } from '@/features/memories/copy'
import type { CoverMedia, MediaItem } from '@/features/memories/types'
import { useToast } from '@/providers/ToastProvider'

type MemoryCoverModalProps = {
  open: boolean
  memoryId: string
  folderId: string
  currentCover: CoverMedia | null
  photos: readonly MediaItem[]
  onClose: () => void
  onUpdated: () => void
}

export function MemoryCoverModal({
  open,
  memoryId,
  folderId,
  currentCover,
  photos,
  onClose,
  onUpdated,
}: MemoryCoverModalProps) {
  const toast = useToast()
  const { memoryDetail, folderDialogs, toasts } = memoriesCopy
  const initialSelected =
    currentCover !== null && !currentCover.isAuto ? currentCover.mediaId : null
  const [selectedId, setSelectedId] = useState<string | null>(initialSelected)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function save(mediaId: string | null) {
    setSaving(true)
    setError(null)
    const res = await setMemoryCoverAction(memoryId, folderId, mediaId)
    setSaving(false)
    if (!res.ok) {
      setError(res.error.message)
      return
    }
    toast.success(mediaId === null ? toasts.coverRemoved : toasts.coverUpdated)
    onUpdated()
    onClose()
  }

  return (
    <Modal
      open={open}
      title={memoryDetail.chooseCoverTitle}
      closeLabel={folderDialogs.close}
      onClose={onClose}
      busy={saving}
      size="lg"
    >
      <div className="flex flex-col gap-4">
        <p className="m-0 text-xs text-muted">{memoryDetail.chooseCoverHint}</p>
        {error !== null ? <InlineAlert>{error}</InlineAlert> : null}

        {photos.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-line bg-canvas/60 px-4 py-8 text-center text-sm text-muted">
            {memoryDetail.chooseCoverEmpty}
          </div>
        ) : (
          <div className="grid max-h-[300px] grid-cols-3 gap-2.5 overflow-y-auto pr-1 sm:grid-cols-4">
            {photos.map((photo) => {
              const selected = selectedId === photo.id
              return (
                <UnstyledButton
                  key={photo.id}
                  aria-pressed={selected}
                  onClick={() => setSelectedId(photo.id)}
                  className={`relative aspect-square overflow-hidden rounded-xl border-2 bg-canvas transition-all ${
                    selected
                      ? 'border-primary ring-2 ring-primary/25'
                      : 'border-transparent hover:border-line'
                  }`}
                >
                  {photo.url !== null ? (
                    <Image src={photo.url} alt="" fill unoptimized className="object-cover" />
                  ) : null}
                  {selected ? (
                    <span className="absolute top-1.5 right-1.5 inline-flex size-6 items-center justify-center rounded-full bg-primary text-on-primary shadow">
                      <CheckIcon size={14} />
                    </span>
                  ) : null}
                </UnstyledButton>
              )
            })}
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
          <Button
            variant="ghost"
            size="sm"
            disabled={saving || (currentCover === null && selectedId === null)}
            onClick={() => void save(null)}
          >
            {folderDialogs.coverRemove}
          </Button>
          <div className="flex gap-2">
            <Button variant="secondary" size="sm" onClick={onClose} disabled={saving}>
              {folderDialogs.cancel}
            </Button>
            <Button
              size="sm"
              loading={saving}
              disabled={selectedId === null}
              onClick={() => void save(selectedId)}
            >
              {folderDialogs.save}
            </Button>
          </div>
        </div>
      </div>
    </Modal>
  )
}
