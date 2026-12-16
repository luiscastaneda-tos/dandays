'use client'

import { useState } from 'react'
import { Button } from '@/components/atoms/Button'
import { ConfirmDialog } from '@/components/molecules/ConfirmDialog'
import { Modal } from '@/components/molecules/Modal'
import { isNextNavigationError } from '@/lib/action-result'
import { appCopy } from '@/lib/app-copy'
import { deleteFolderAction, type DeleteFolderActionResult } from '@/features/memories/actions'
import { memoriesCopy } from '@/features/memories/copy'
import { useToast } from '@/providers/ToastProvider'

type FolderDeleteDialogProps = {
  folder: { id: string; name: string; parentId: string | null } | null
  onClose: () => void
  onDeleted: () => void
}

export function FolderDeleteDialog({ folder, onClose, onDeleted }: FolderDeleteDialogProps) {
  const toast = useToast()
  const { folderDialogs, toasts } = memoriesCopy
  const [pending, setPending] = useState(false)
  const [notEmptyCounts, setNotEmptyCounts] = useState<{
    childFolderCount: number
    memoryCount: number
  } | null>(null)

  if (folder === null) {
    return null
  }

  function handleClose() {
    setNotEmptyCounts(null)
    onClose()
  }

  async function handleConfirm() {
    if (folder === null) {
      return
    }
    setPending(true)
    let res: DeleteFolderActionResult
    try {
      res = await deleteFolderAction(folder.id, folder.parentId)
    } catch (error: unknown) {
      setPending(false)
      if (isNextNavigationError(error)) {
        throw error
      }
      toast.error(appCopy.errors.unexpected)
      handleClose()
      return
    }
    setPending(false)
    if (res.ok) {
      toast.success(toasts.folderDeleted)
      setNotEmptyCounts(null)
      onDeleted()
      onClose()
      return
    }
    if (res.code === 'FOLDER_NOT_EMPTY') {
      setNotEmptyCounts({
        childFolderCount: res.childFolderCount,
        memoryCount: res.memoryCount,
      })
      return
    }
    toast.error(res.message)
    handleClose()
  }

  if (notEmptyCounts !== null) {
    return (
      <Modal
        open
        title={folderDialogs.notEmptyTitle}
        closeLabel={folderDialogs.close}
        onClose={handleClose}
        size="sm"
      >
        <div className="flex flex-col gap-5">
          <p className="m-0 text-[15px] leading-relaxed text-ink-soft">
            {folderDialogs.notEmptyDescription(
              notEmptyCounts.childFolderCount,
              notEmptyCounts.memoryCount,
            )}
          </p>
          <div className="flex justify-end">
            <Button size="sm" onClick={handleClose}>
              {folderDialogs.notEmptyClose}
            </Button>
          </div>
        </div>
      </Modal>
    )
  }

  return (
    <ConfirmDialog
      open
      title={folderDialogs.deleteTitle(folder.name)}
      description={folderDialogs.deleteDescription}
      confirmLabel={folderDialogs.deleteConfirm}
      cancelLabel={folderDialogs.cancel}
      closeLabel={folderDialogs.close}
      pending={pending}
      onConfirm={() => void handleConfirm()}
      onClose={handleClose}
    />
  )
}
