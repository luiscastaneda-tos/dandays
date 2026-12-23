'use client'

import { Button } from '@/components/atoms/Button'
import { AlertIcon, CheckIcon, CloseIcon } from '@/components/atoms/icons'
import { Modal } from '@/components/molecules/Modal'
import { memoriesCopy } from '@/features/memories/copy'

type PrivacyPublicConfirmModalProps = {
  open: boolean
  isEditMode: boolean
  saving: boolean
  willShowList: string[]
  onCancel: () => void
  onConfirm: () => void
}

export function PrivacyPublicConfirmModal({
  open,
  isEditMode,
  saving,
  willShowList,
  onCancel,
  onConfirm,
}: PrivacyPublicConfirmModalProps) {
  const { folderDialogs, privacyModal, share } = memoriesCopy
  const { enableModal } = share.publicLink

  return (
    <Modal
      open={open}
      title={privacyModal.confirmPublic.title}
      closeLabel={folderDialogs.close}
      onClose={onCancel}
      busy={saving}
      size="md"
    >
      <div className="flex flex-col gap-4">
        <div className="flex items-start gap-2.5 rounded-field bg-warning-soft px-4 py-3 text-sm leading-relaxed text-warning">
          <AlertIcon size={18} className="mt-0.5 flex-none" />
          <p className="m-0">
            <strong className="font-semibold">{enableModal.warningLead}</strong>
            {enableModal.warningTail}
          </p>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div className="flex flex-col gap-2 rounded-2xl border border-line-soft bg-canvas/55 p-3.5">
            <h3 className="m-0 text-xs font-semibold tracking-[0.04em] text-ink uppercase">
              {enableModal.willShowHeading}
            </h3>
            <ul className="m-0 flex list-none flex-col gap-1.5 p-0 text-xs leading-relaxed text-ink-soft">
              {willShowList.map((item) => (
                <li key={item} className="flex items-start gap-2">
                  <CheckIcon size={14} className="mt-0.5 flex-none text-success" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="flex flex-col gap-2 rounded-2xl border border-line-soft bg-canvas/55 p-3.5">
            <h3 className="m-0 text-xs font-semibold tracking-[0.04em] text-ink uppercase">
              {enableModal.wontShowHeading}
            </h3>
            <ul className="m-0 flex list-none flex-col gap-1.5 p-0 text-xs leading-relaxed text-ink-soft">
              {enableModal.wontShowItems.map((item) => (
                <li key={item} className="flex items-start gap-2">
                  <CloseIcon size={14} className="mt-0.5 flex-none text-muted" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>

        <p className="m-0 text-xs text-muted">
          {isEditMode ? privacyModal.confirmPublic.saveNote : privacyModal.confirmPublic.draftNote}
        </p>

        <div className="flex flex-wrap justify-end gap-2.5">
          <Button variant="secondary" size="sm" disabled={saving} onClick={onCancel}>
            {folderDialogs.cancel}
          </Button>
          <Button variant="primary" size="sm" loading={saving} onClick={onConfirm}>
            {privacyModal.confirmPublic.confirm}
          </Button>
        </div>
      </div>
    </Modal>
  )
}
