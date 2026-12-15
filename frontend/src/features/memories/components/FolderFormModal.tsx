'use client'

import { useReducer, type FormEvent } from 'react'
import { Button } from '@/components/atoms/Button'
import { InlineAlert } from '@/components/molecules/InlineAlert'
import { Modal } from '@/components/molecules/Modal'
import { SelectField } from '@/components/molecules/SelectField'
import { TextField } from '@/components/molecules/TextField'
import type { FieldErrors } from '@/lib/action-result'
import { createFolderAction, updateFolderAction } from '@/features/memories/actions'
import { memoriesCopy } from '@/features/memories/copy'
import type { FolderOption } from '@/features/memories/types'
import { useToast } from '@/providers/ToastProvider'

type FolderFormMode = 'create' | 'rename' | 'move'

type FolderFormState = {
  name: string
  parentId: string
  submitting: boolean
  formError: string | null
  fieldErrors: FieldErrors
}

type FolderFormAction =
  | { type: 'set_name'; value: string }
  | { type: 'set_parent'; value: string }
  | { type: 'submit_start' }
  | { type: 'submit_failed'; formError: string | null; fieldErrors?: FieldErrors }

function folderFormReducer(state: FolderFormState, action: FolderFormAction): FolderFormState {
  switch (action.type) {
    case 'set_name':
      return {
        ...state,
        name: action.value,
        fieldErrors: { ...state.fieldErrors, name: undefined },
      }
    case 'set_parent':
      return {
        ...state,
        parentId: action.value,
        fieldErrors: { ...state.fieldErrors, parentId: undefined },
      }
    case 'submit_start':
      return { ...state, submitting: true, formError: null, fieldErrors: {} }
    case 'submit_failed':
      return {
        ...state,
        submitting: false,
        formError: action.formError,
        fieldErrors: action.fieldErrors ?? {},
      }
  }
}

function collectDescendantIds(
  rootId: string,
  options: readonly FolderOption[],
): ReadonlySet<string> {
  const blocked = new Set<string>([rootId])
  let grew = true
  while (grew) {
    grew = false
    for (const option of options) {
      if (option.parentId !== null && blocked.has(option.parentId) && !blocked.has(option.id)) {
        blocked.add(option.id)
        grew = true
      }
    }
  }
  return blocked
}

type FolderFormModalProps = {
  open: boolean
  mode: FolderFormMode
  folderOptions: readonly FolderOption[]
  initialFolder?: { id: string; name: string; parentId: string | null }
  defaultParentId?: string | null
  onClose: () => void
  onSaved: (folderId: string) => void
}

export function FolderFormModal({
  open,
  mode,
  folderOptions,
  initialFolder,
  defaultParentId = null,
  onClose,
  onSaved,
}: FolderFormModalProps) {
  const toast = useToast()
  const { folderDialogs, privacy, toasts } = memoriesCopy
  const initialParent =
    mode === 'create' ? (defaultParentId ?? '') : (initialFolder?.parentId ?? '')

  const [state, dispatch] = useReducer(folderFormReducer, {
    name: mode === 'create' ? '' : (initialFolder?.name ?? ''),
    parentId: initialParent,
    submitting: false,
    formError: null,
    fieldErrors: {},
  })

  const blockedIds =
    mode === 'move' && initialFolder !== undefined
      ? collectDescendantIds(initialFolder.id, folderOptions)
      : null

  const selectedParent =
    state.parentId === ''
      ? null
      : (folderOptions.find((option) => option.id === state.parentId) ?? null)

  const title =
    mode === 'create'
      ? folderDialogs.createTitle
      : mode === 'rename'
        ? folderDialogs.renameTitle
        : folderDialogs.moveTitle

  const submitLabel =
    mode === 'create'
      ? folderDialogs.createSubmit
      : mode === 'move'
        ? folderDialogs.moveSubmit
        : folderDialogs.save

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    dispatch({ type: 'submit_start' })

    if (mode === 'create') {
      const result = await createFolderAction({
        name: state.name,
        parentId: state.parentId === '' ? null : state.parentId,
      })
      if (!result.ok) {
        dispatch({
          type: 'submit_failed',
          formError: result.error.fieldErrors === undefined ? result.error.message : null,
          fieldErrors: result.error.fieldErrors,
        })
        return
      }
      toast.success(toasts.folderCreated)
      onSaved(result.data.id)
      onClose()
      return
    }

    if (initialFolder === undefined) {
      onClose()
      return
    }

    const result = await updateFolderAction(
      initialFolder.id,
      mode === 'rename'
        ? { name: state.name }
        : { parentId: state.parentId === '' ? null : state.parentId },
      initialFolder.parentId,
    )
    if (!result.ok) {
      dispatch({
        type: 'submit_failed',
        formError: result.error.fieldErrors === undefined ? result.error.message : null,
        fieldErrors: result.error.fieldErrors,
      })
      return
    }
    toast.success(mode === 'rename' ? toasts.folderRenamed : toasts.folderMoved)
    onSaved(result.data.id)
    onClose()
  }

  return (
    <Modal
      open={open}
      title={title}
      closeLabel={folderDialogs.close}
      onClose={onClose}
      busy={state.submitting}
      size="sm"
    >
      <form onSubmit={(event) => void handleSubmit(event)} className="flex flex-col gap-4">
        {state.formError !== null ? <InlineAlert>{state.formError}</InlineAlert> : null}

        {mode !== 'move' ? (
          <TextField
            id="folder-name-input"
            label={folderDialogs.nameLabel}
            value={state.name}
            maxLength={80}
            placeholder={folderDialogs.namePlaceholder}
            autoFocus
            error={state.fieldErrors.name?.[0]}
            onChange={(event) => dispatch({ type: 'set_name', value: event.target.value })}
          />
        ) : null}

        {mode !== 'rename' ? (
          <SelectField
            id="folder-parent-select"
            label={folderDialogs.parentLabel}
            value={state.parentId}
            disabled={state.submitting}
            error={state.fieldErrors.parentId?.[0]}
            onChange={(event) => dispatch({ type: 'set_parent', value: event.target.value })}
          >
            <option value="">{folderDialogs.rootOption}</option>
            {folderOptions.map((option) => (
              <option
                key={option.id}
                value={option.id}
                disabled={blockedIds !== null && blockedIds.has(option.id)}
              >
                {`${'\u00A0\u00A0'.repeat(option.depth)}${option.depth > 0 ? '↳ ' : ''}${option.name}`}
              </option>
            ))}
          </SelectField>
        ) : null}

        {mode === 'create' && selectedParent !== null ? (
          <div className="rounded-2xl bg-avatar-sky/50 px-3.5 py-2.5 text-xs leading-relaxed text-avatar-sky-ink">
            {selectedParent.access !== null && selectedParent.access.peopleCount > 0
              ? folderDialogs.inheritNotice(
                  selectedParent.name,
                  privacy.viewersInline(
                    selectedParent.access.preview.map((person) => person.displayName),
                    selectedParent.access.peopleCount,
                  ),
                )
              : folderDialogs.inheritPrivateNotice(selectedParent.name)}
          </div>
        ) : null}

        {mode === 'move' ? (
          <div className="rounded-2xl bg-warning-soft px-3.5 py-2.5 text-xs leading-relaxed text-warning">
            {folderDialogs.moveWarning}
          </div>
        ) : null}

        <div className="flex justify-end gap-2.5 pt-2">
          <Button variant="secondary" size="sm" onClick={onClose} disabled={state.submitting}>
            {folderDialogs.cancel}
          </Button>
          <Button
            type="submit"
            size="sm"
            loading={state.submitting}
            disabled={mode !== 'move' && state.name.trim() === ''}
          >
            {submitLabel}
          </Button>
        </div>
      </form>
    </Modal>
  )
}
