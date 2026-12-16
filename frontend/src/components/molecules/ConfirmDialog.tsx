'use client'

import type { ReactNode } from 'react'
import { Button } from '@/components/atoms/Button'
import { Modal } from '@/components/molecules/Modal'

type ConfirmDialogProps = {
  open: boolean
  title: string
  description: ReactNode
  confirmLabel: string
  confirmVariant?: 'primary' | 'danger'
  cancelLabel: string
  closeLabel: string
  pending?: boolean
  onConfirm: () => void
  onClose: () => void
}

export function ConfirmDialog({
  open,
  title,
  description,
  confirmLabel,
  confirmVariant = 'danger',
  cancelLabel,
  closeLabel,
  pending = false,
  onConfirm,
  onClose,
}: ConfirmDialogProps) {
  return (
    <Modal
      open={open}
      title={title}
      closeLabel={closeLabel}
      onClose={onClose}
      busy={pending}
      size="sm"
    >
      <div className="flex flex-col gap-6">
        {typeof description === 'string' ? (
          <p className="m-0 text-[15px] leading-relaxed text-ink-soft">{description}</p>
        ) : (
          <div className="flex flex-col gap-3 text-[15px] leading-relaxed text-ink-soft">
            {description}
          </div>
        )}
        <div className="flex flex-wrap justify-end gap-2.5">
          <Button variant="secondary" size="sm" onClick={onClose} disabled={pending}>
            {cancelLabel}
          </Button>
          <Button variant={confirmVariant} size="sm" loading={pending} onClick={onConfirm}>
            {confirmLabel}
          </Button>
        </div>
      </div>
    </Modal>
  )
}
