'use client'

import { ConfirmDialog } from '@/components/molecules/ConfirmDialog'
import { memoriesCopy } from '@/features/memories/copy'
import type { MemoryViewMode } from '@/features/memories/types'

type PrivacyPublicDisableDialogProps = {
  open: boolean
  viewMode: MemoryViewMode
  saving: boolean
  onCancel: () => void
  onConfirm: () => void
}

export function PrivacyPublicDisableDialog({
  open,
  viewMode,
  saving,
  onCancel,
  onConfirm,
}: PrivacyPublicDisableDialogProps) {
  const { folderDialogs, privacyModal } = memoriesCopy

  return (
    <ConfirmDialog
      open={open}
      title={privacyModal.confirmUnpublic.title}
      description={
        <>
          <p className="m-0">
            {privacyModal.confirmUnpublic.bodyStart}
            <strong className="font-semibold text-ink">
              {privacyModal.confirmUnpublic.bodyStrong}
            </strong>
            {privacyModal.confirmUnpublic.bodyEnd}
          </p>
          <p className="m-0 rounded-xl bg-canvas px-3 py-2 text-xs font-medium text-ink">
            {privacyModal.confirmUnpublic.remainingMode(privacyModal.modeLabels[viewMode])}
          </p>
        </>
      }
      confirmLabel={privacyModal.confirmUnpublic.confirm}
      confirmVariant="danger"
      cancelLabel={folderDialogs.cancel}
      closeLabel={folderDialogs.close}
      pending={saving}
      onConfirm={onConfirm}
      onClose={onCancel}
    />
  )
}
