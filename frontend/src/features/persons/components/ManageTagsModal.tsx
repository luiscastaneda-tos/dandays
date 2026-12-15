'use client'

import type { FormEvent } from 'react'
import { Button } from '@/components/atoms/Button'
import { Input } from '@/components/atoms/Input'
import { PencilIcon, TrashIcon } from '@/components/atoms/icons'
import { ConfirmDialog } from '@/components/molecules/ConfirmDialog'
import { FieldError } from '@/components/molecules/FieldError'
import { Modal } from '@/components/molecules/Modal'
import { personsCopy } from '@/features/persons/copy'
import { useManageTags } from '@/features/persons/hooks/useManageTags'
import { TAG_NAME_MAX_LENGTH } from '@/features/persons/schemas'
import type { TagItem } from '@/features/persons/types'

type ManageTagsModalProps = {
  open: boolean
  tags: TagItem[]
  onClose: () => void
  onMutated: (deletedTagId?: string) => void
}

export function ManageTagsModal({ open, tags, onClose, onMutated }: ManageTagsModalProps) {
  const { tagsModal, form } = personsCopy
  const {
    state,
    isBusy,
    setCreateName,
    startEdit,
    setEditName,
    cancelEdit,
    requestDelete,
    cancelDelete,
    submitCreate,
    submitRename,
    confirmDelete,
  } = useManageTags(onMutated)

  function handleCreateSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    void submitCreate()
  }

  return (
    <>
      <Modal
        open={open}
        title={tagsModal.title}
        closeLabel={form.closeModal}
        onClose={onClose}
        busy={isBusy}
        size="md"
      >
        <div className="flex flex-col gap-5">
          <form onSubmit={handleCreateSubmit} noValidate className="flex flex-col gap-2">
            <div className="flex gap-2">
              <Input
                id="new-tag-name"
                value={state.createName}
                onChange={(event) => setCreateName(event.target.value)}
                aria-label={tagsModal.newLabel}
                placeholder={tagsModal.newPlaceholder}
                maxLength={TAG_NAME_MAX_LENGTH}
                aria-invalid={state.createError === undefined ? undefined : true}
                aria-describedby={
                  state.createError === undefined ? undefined : 'new-tag-name-error'
                }
              />
              <Button type="submit" size="sm" loading={state.creating} className="flex-none">
                {tagsModal.addButton}
              </Button>
            </div>
            <FieldError id="new-tag-name-error" message={state.createError} />
          </form>

          {tags.length === 0 ? (
            <p className="m-0 rounded-2xl border border-dashed border-line bg-canvas px-4 py-6 text-center text-sm text-muted">
              {tagsModal.empty}
            </p>
          ) : (
            <ul className="m-0 flex list-none flex-col gap-2 p-0">
              {tags.map((tag) => {
                const editing = state.editing?.id === tag.id ? state.editing : null
                const editErrorId = `edit-tag-${tag.id}-error`
                return (
                  <li
                    key={tag.id}
                    className="flex flex-col gap-2 rounded-2xl border border-line-soft bg-surface px-3.5 py-2.5"
                  >
                    {editing !== null ? (
                      <>
                        <div className="flex items-center gap-2">
                          <Input
                            value={editing.name}
                            onChange={(event) => setEditName(event.target.value)}
                            maxLength={TAG_NAME_MAX_LENGTH}
                            aria-label={`${tagsModal.rename} ${tag.name}`}
                            aria-invalid={editing.error === undefined ? undefined : true}
                            aria-describedby={editing.error === undefined ? undefined : editErrorId}
                          />
                          <Button
                            size="sm"
                            loading={editing.saving}
                            onClick={() => void submitRename()}
                          >
                            {tagsModal.save}
                          </Button>
                          <Button
                            variant="ghost"
                            size="sm"
                            disabled={editing.saving}
                            onClick={cancelEdit}
                          >
                            {form.cancel}
                          </Button>
                        </div>
                        <FieldError id={editErrorId} message={editing.error} />
                      </>
                    ) : (
                      <div className="flex items-center justify-between gap-3">
                        <div className="min-w-0">
                          <p className="m-0 truncate text-sm font-medium text-ink">{tag.name}</p>
                          <p className="m-0 text-xs text-muted">
                            {tagsModal.personCount(tag.personCount)}
                          </p>
                        </div>
                        <div className="flex flex-none items-center gap-1">
                          <Button
                            variant="ghost"
                            size="sm"
                            disabled={isBusy}
                            aria-label={`${tagsModal.rename} ${tag.name}`}
                            onClick={() => startEdit(tag)}
                          >
                            <PencilIcon />
                          </Button>
                          <Button
                            variant="danger-ghost"
                            size="sm"
                            disabled={isBusy}
                            aria-label={`${tagsModal.delete} ${tag.name}`}
                            onClick={() => requestDelete(tag)}
                          >
                            <TrashIcon />
                          </Button>
                        </div>
                      </div>
                    )}
                  </li>
                )
              })}
            </ul>
          )}
        </div>
      </Modal>

      <ConfirmDialog
        open={state.deleting !== null}
        title={state.deleting === null ? '' : tagsModal.confirmDeleteTitle(state.deleting.tag.name)}
        description={tagsModal.confirmDeleteText}
        confirmLabel={tagsModal.confirmDeleteAction}
        cancelLabel={form.cancel}
        closeLabel={form.closeModal}
        pending={state.deleting?.pending === true}
        onConfirm={() => void confirmDelete()}
        onClose={cancelDelete}
      />
    </>
  )
}
