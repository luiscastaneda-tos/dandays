'use client'

import { Button } from '@/components/atoms/Button'
import { AlertIcon } from '@/components/atoms/icons'
import { ConfirmDialog } from '@/components/molecules/ConfirmDialog'
import { InlineAlert } from '@/components/molecules/InlineAlert'
import { Modal } from '@/components/molecules/Modal'
import { PrivacyPublicConfirmModal } from '@/features/memories/components/PrivacyPublicConfirmModal'
import { PrivacyPublicDisableDialog } from '@/features/memories/components/PrivacyPublicDisableDialog'
import { PrivacyUploadSection } from '@/features/memories/components/PrivacyUploadSection'
import { PrivacyViewSection } from '@/features/memories/components/PrivacyViewSection'
import { memoriesCopy } from '@/features/memories/copy'
import {
  useMemoryPrivacy,
  type UseMemoryPrivacyProps,
} from '@/features/memories/hooks/useMemoryPrivacy'

export function MemoryPrivacyModal(props: UseMemoryPrivacyProps) {
  const { open, onClose } = props
  const { folderDialogs, privacyModal, share } = memoriesCopy
  const {
    isEditMode,
    state,
    dispatch,
    handleRequestClose,
    commitChanges,
    handlePrimarySubmit,
    contactsLocked,
    viewGrantKeys,
    uploadGrantKeys,
    selectedViewExcludedKeys,
    unpinnedViewGrants,
    uploaderOnlyNames,
    willShowList,
    inheritedFolder,
    inheritedPeoplePreview,
  } = useMemoryPrivacy(props)

  const modalTitle =
    props.memoryId !== undefined ? privacyModal.title(props.memoryTitle) : privacyModal.draftTitle

  return (
    <>
      <Modal
        open={open}
        title={modalTitle}
        closeLabel={folderDialogs.close}
        onClose={handleRequestClose}
        busy={state.saving}
        size="lg"
      >
        <div className="flex flex-col gap-5">
          <p className="m-0 -mt-1 text-xs leading-relaxed text-muted">
            {isEditMode ? privacyModal.subtitle : privacyModal.draftSubtitle}
          </p>

          {state.error !== null ? <InlineAlert>{state.error}</InlineAlert> : null}

          {state.loading ? (
            <div className="flex flex-col gap-3 py-2">
              {[0, 1, 2, 3].map((index) => (
                <div key={index} className="h-14 animate-pulse rounded-2xl bg-canvas" />
              ))}
            </div>
          ) : (
            <>
              <PrivacyViewSection
                open={open}
                state={state}
                contactsLocked={contactsLocked}
                inheritedFolder={inheritedFolder}
                inheritedPeoplePreview={inheritedPeoplePreview}
                viewGrantKeys={viewGrantKeys}
                selectedViewExcludedKeys={selectedViewExcludedKeys}
                unpinnedViewGrants={unpinnedViewGrants}
                dispatch={dispatch}
              />

              <PrivacyUploadSection
                open={open}
                state={state}
                inheritedFolderName={inheritedFolder?.name ?? null}
                uploadGrantKeys={uploadGrantKeys}
                dispatch={dispatch}
              />

              {uploaderOnlyNames.length > 0 ? (
                <div className="flex items-start gap-2 rounded-2xl bg-warning-soft px-3.5 py-2.5 text-xs leading-relaxed text-warning">
                  <AlertIcon size={15} className="mt-0.5 flex-none" />
                  <p className="m-0">{privacyModal.uploaderAlsoViewsNote(uploaderOnlyNames)}</p>
                </div>
              ) : null}

              <div className="flex items-center justify-between gap-3 border-t border-divider-soft pt-3">
                <span className="text-xs text-muted">
                  {isEditMode ? privacyModal.notifyFooter : privacyModal.draftFooter}
                </span>
                <Button size="sm" loading={state.saving} onClick={handlePrimarySubmit}>
                  {isEditMode ? privacyModal.save : privacyModal.done}
                </Button>
              </div>
            </>
          )}
        </div>
      </Modal>

      <PrivacyPublicConfirmModal
        open={state.confirmDialog === 'make_public'}
        isEditMode={isEditMode}
        saving={state.saving}
        willShowList={willShowList}
        onCancel={() => dispatch({ type: 'set_confirm_dialog', dialog: null })}
        onConfirm={() => void commitChanges()}
      />

      <PrivacyPublicDisableDialog
        open={state.confirmDialog === 'remove_public'}
        viewMode={state.viewMode}
        saving={state.saving}
        onCancel={() => dispatch({ type: 'set_confirm_dialog', dialog: null })}
        onConfirm={() => void commitChanges()}
      />

      <ConfirmDialog
        open={state.confirmDialog === 'discard'}
        title={share.discardTitle}
        description={share.discardDescription}
        confirmLabel={share.discardConfirm}
        cancelLabel={share.discardKeep}
        closeLabel={folderDialogs.close}
        onConfirm={() => {
          dispatch({ type: 'set_confirm_dialog', dialog: null })
          onClose()
        }}
        onClose={() => dispatch({ type: 'set_confirm_dialog', dialog: null })}
      />
    </>
  )
}
