'use client'

import { AlertIcon, CheckIcon, CloseIcon } from '@/components/atoms/icons'
import { Button } from '@/components/atoms/Button'
import { ConfirmDialog } from '@/components/molecules/ConfirmDialog'
import { Modal } from '@/components/molecules/Modal'
import { memoriesCopy } from '@/features/memories/copy'
import type {
  PublicLinkModal,
  PublicLinkPendingAction,
} from '@/features/memories/hooks/publicLink.reducer'

type PublicLinkConfirmDialogsProps = {
  modal: PublicLinkModal
  pendingAction: PublicLinkPendingAction
  ownerName?: string | null
  disableExtraNote?: string | null
  onClose: () => void
  onConfirmEnable: () => void
  onConfirmDisable: () => void
  onConfirmRotate: () => void
}

export function PublicLinkConfirmDialogs({
  modal,
  pendingAction,
  ownerName = null,
  disableExtraNote = null,
  onClose,
  onConfirmEnable,
  onConfirmDisable,
  onConfirmRotate,
}: PublicLinkConfirmDialogsProps) {
  const { folderDialogs, share } = memoriesCopy
  const { enableModal, disableModal, rotateModal } = share.publicLink
  const trimmedOwner = ownerName?.trim() ?? ''
  const ownerLine =
    trimmedOwner !== ''
      ? enableModal.willShowOwner(trimmedOwner)
      : enableModal.willShowOwnerFallback
  const willShowList = [...enableModal.willShowItems, ownerLine]

  return (
    <>
      <Modal
        open={modal === 'enable'}
        title={enableModal.title}
        closeLabel={folderDialogs.close}
        onClose={onClose}
        busy={pendingAction === 'enable'}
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

          <p className="m-0 text-xs text-muted">{enableModal.footerNote}</p>

          <div className="flex flex-wrap justify-end gap-2.5">
            <Button
              variant="secondary"
              size="sm"
              onClick={onClose}
              disabled={pendingAction === 'enable'}
            >
              {folderDialogs.cancel}
            </Button>
            <Button
              variant="primary"
              size="sm"
              loading={pendingAction === 'enable'}
              onClick={onConfirmEnable}
            >
              {enableModal.confirm}
            </Button>
          </div>
        </div>
      </Modal>

      <ConfirmDialog
        open={modal === 'disable'}
        title={disableModal.title}
        description={
          <>
            <p className="m-0">
              {disableModal.bodyStart}
              <strong className="font-semibold text-ink">{disableModal.bodyStrong}</strong>
              {disableModal.bodyEnd}
            </p>
            <p className="m-0 rounded-xl bg-danger-soft px-3 py-2 text-xs font-medium text-danger">
              {disableModal.redNote}
            </p>
            {disableExtraNote !== null ? (
              <p className="m-0 text-xs font-medium text-ink">{disableExtraNote}</p>
            ) : null}
          </>
        }
        confirmLabel={disableModal.confirm}
        confirmVariant="danger"
        cancelLabel={folderDialogs.cancel}
        closeLabel={folderDialogs.close}
        pending={pendingAction === 'disable'}
        onConfirm={onConfirmDisable}
        onClose={onClose}
      />

      <ConfirmDialog
        open={modal === 'rotate'}
        title={rotateModal.title}
        description={
          <>
            <p className="m-0">
              {rotateModal.bodyStart}
              <strong className="font-semibold text-ink">{rotateModal.bodyStrong}</strong>
              {rotateModal.bodyEnd}
            </p>
            <p className="m-0 rounded-xl bg-danger-soft px-3 py-2 text-xs font-medium text-danger">
              {rotateModal.redNote}
            </p>
          </>
        }
        confirmLabel={rotateModal.confirm}
        confirmVariant="primary"
        cancelLabel={folderDialogs.cancel}
        closeLabel={folderDialogs.close}
        pending={pendingAction === 'rotate'}
        onConfirm={onConfirmRotate}
        onClose={onClose}
      />
    </>
  )
}
