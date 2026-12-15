'use client'

import { useState, type FormEvent } from 'react'
import { avatarToneFor } from '@/components/atoms/avatar-tone'
import { Button } from '@/components/atoms/Button'
import { Chip } from '@/components/atoms/Chip'
import { AvatarPicker } from '@/components/molecules/AvatarPicker'
import { ConfirmDialog } from '@/components/molecules/ConfirmDialog'
import { DateField } from '@/components/molecules/DateField'
import { Modal } from '@/components/molecules/Modal'
import { TextField } from '@/components/molecules/TextField'
import { avatarContentTypes } from '@/lib/avatar-upload'
import { initialsOf } from '@/lib/initials'
import { TagSelector } from '@/features/persons/components/TagSelector'
import { UserSearchPanel } from '@/features/persons/components/UserSearchPanel'
import { personsCopy } from '@/features/persons/copy'
import { usePersonForm } from '@/features/persons/hooks/usePersonForm'
import type { PersonItem, TagItem } from '@/features/persons/types'

type PersonFormModalProps = {
  open: boolean
  mode: 'create' | 'edit'
  person?: PersonItem
  tags: TagItem[]
  onClose: () => void
  onSaved: (person: PersonItem) => void
  onDeleted?: (personId: string) => void
  onTagCreated: (tag: TagItem) => void
}

export function PersonFormModal({
  open,
  mode,
  person,
  tags,
  onClose,
  onSaved,
  onDeleted,
  onTagCreated,
}: PersonFormModalProps) {
  const { form } = personsCopy
  const [activeTab, setActiveTab] = useState<'unlinked' | 'search'>('unlinked')
  const {
    state,
    linkedUser,
    isBusy,
    mergeTags,
    setField,
    setTagIds,
    registerCreatedTag,
    setFile,
    clearSavedAvatar,
    openDeleteConfirm,
    closeDeleteConfirm,
    submit,
    confirmDelete,
  } = usePersonForm({ mode, person, onSaved, onDeleted, onClose })

  const editedPerson = mode === 'edit' ? person : undefined
  const isEdit = editedPerson !== undefined
  const displayFallback = linkedUser !== null ? linkedUser.displayName : state.nickname
  const initialAvatarSrc = state.clearCustomAvatar
    ? (linkedUser?.avatarUrl ?? null)
    : (editedPerson?.avatarUrl ?? null)
  const canRemoveInitial =
    editedPerson !== undefined && editedPerson.hasCustomAvatar && !state.clearCustomAvatar
  const title =
    editedPerson !== undefined ? form.editTitle(editedPerson.displayName) : form.addTitle
  const mergedTags = mergeTags(tags)

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    void submit()
  }

  return (
    <>
      <Modal
        open={open}
        title={title}
        closeLabel={form.closeModal}
        onClose={onClose}
        busy={isBusy}
        size="md"
      >
        <div className="flex flex-col gap-5">
          {!isEdit ? (
            <div
              role="tablist"
              className="grid grid-cols-2 rounded-full border border-line-soft bg-canvas p-1"
            >
              <Chip
                id="tab-person-unlinked"
                role="tab"
                variant="subtle"
                selected={activeTab === 'unlinked'}
                aria-selected={activeTab === 'unlinked'}
                aria-controls="panel-person-unlinked"
                onClick={() => setActiveTab('unlinked')}
                className="justify-center py-2 text-sm font-semibold"
              >
                {form.tabUnlinked}
              </Chip>
              <Chip
                id="tab-person-search"
                role="tab"
                variant="subtle"
                selected={activeTab === 'search'}
                aria-selected={activeTab === 'search'}
                aria-controls="panel-person-search"
                onClick={() => setActiveTab('search')}
                className="justify-center py-2 text-sm font-semibold"
              >
                {form.tabSearch}
              </Chip>
            </div>
          ) : null}

          {!isEdit && activeTab === 'search' ? (
            <div role="tabpanel" id="panel-person-search" aria-labelledby="tab-person-search">
              <UserSearchPanel onNavigate={onClose} />
            </div>
          ) : (
            <div
              role={isEdit ? undefined : 'tabpanel'}
              id={isEdit ? undefined : 'panel-person-unlinked'}
              aria-labelledby={isEdit ? undefined : 'tab-person-unlinked'}
            >
              <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-4">
                <AvatarPicker
                  id="person-avatar-input"
                  accept={avatarContentTypes.join(',')}
                  initials={initialsOf(displayFallback)}
                  initialSrc={initialAvatarSrc}
                  canRemoveInitial={canRemoveInitial}
                  size="md"
                  tone={editedPerson !== undefined ? avatarToneFor(editedPerson.id) : 'lilac'}
                  layout="row"
                  uploadLabel={form.photoUpload}
                  changeLabel={form.photoChange}
                  removeLabel={linkedUser !== null ? form.photoUseTheirs : form.photoRemove}
                  previewAlt={form.photoAlt}
                  hint={linkedUser !== null ? form.photoLinkedHint : form.photoOptionalHint}
                  error={state.fieldErrors.avatar?.[0]}
                  onFileChange={setFile}
                  onRemove={clearSavedAvatar}
                />

                <TextField
                  id="person-nickname"
                  name="nickname"
                  label={linkedUser !== null ? form.nickname : `${form.nickname} *`}
                  placeholder={form.nicknamePlaceholder}
                  maxLength={50}
                  required={linkedUser === null}
                  value={state.nickname}
                  onChange={(event) => setField('nickname', event.target.value)}
                  hint={
                    linkedUser !== null
                      ? form.nicknameHintLinked(linkedUser.displayName)
                      : form.nicknameHintUnlinked
                  }
                  error={state.fieldErrors.nickname?.[0]}
                />

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <TextField
                    id="person-relationship"
                    name="relationship"
                    label={form.relationship}
                    placeholder={form.relationshipPlaceholder}
                    maxLength={50}
                    value={state.relationship}
                    onChange={(event) => setField('relationship', event.target.value)}
                    error={state.fieldErrors.relationship?.[0]}
                  />

                  <DateField
                    id="person-birthday"
                    name="birthday"
                    label={form.birthday}
                    value={state.birthday}
                    onValueChange={(value) => setField('birthday', value)}
                    error={state.fieldErrors.birthday?.[0]}
                  />
                </div>

                <TagSelector
                  id="person-tags"
                  tags={mergedTags}
                  selectedIds={state.tagIds}
                  onSelectedChange={setTagIds}
                  onTagCreated={(tag) => {
                    registerCreatedTag(tag)
                    onTagCreated(tag)
                  }}
                />

                <div className="mt-2 flex flex-wrap items-center justify-between gap-3 border-t border-divider-soft pt-4">
                  {isEdit ? (
                    <Button
                      variant="danger-ghost"
                      size="sm"
                      disabled={isBusy}
                      onClick={openDeleteConfirm}
                    >
                      {form.removePerson}
                    </Button>
                  ) : (
                    <span />
                  )}
                  <div className="flex items-center gap-2">
                    <Button variant="secondary" size="sm" onClick={onClose} disabled={isBusy}>
                      {form.cancel}
                    </Button>
                    <Button type="submit" size="sm" loading={state.status === 'submitting'}>
                      {isEdit ? form.saveSubmit : form.addSubmit}
                    </Button>
                  </div>
                </div>
              </form>
            </div>
          )}
        </div>
      </Modal>

      {editedPerson !== undefined ? (
        <ConfirmDialog
          open={state.status === 'confirm-delete' || state.status === 'deleting'}
          title={form.confirmRemoveTitle(editedPerson.displayName)}
          description={form.confirmRemoveText}
          confirmLabel={form.confirmRemoveAction}
          cancelLabel={form.cancel}
          closeLabel={form.closeModal}
          pending={state.status === 'deleting'}
          onConfirm={() => void confirmDelete()}
          onClose={closeDeleteConfirm}
        />
      ) : null}
    </>
  )
}
