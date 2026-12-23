'use client'

import { Modal } from '@/components/molecules/Modal'
import { PersonFormModal } from '@/features/persons/components/PersonFormModal'
import { PersonRelationConfigureStep } from '@/features/persons/components/PersonRelationConfigureStep'
import { PersonRelationPickStep } from '@/features/persons/components/PersonRelationPickStep'
import { personsCopy } from '@/features/persons/copy'
import { usePersonRelationModal } from '@/features/persons/hooks/usePersonRelationModal'
import type { PersonItem, PersonRelationItem, TagItem } from '@/features/persons/types'

type PersonRelationModalProps = {
  open: boolean
  mode: 'add' | 'edit'
  personId: string
  personName: string
  personAvatarUrl: string | null
  existingRelations: PersonRelationItem[]
  editingRelation?: PersonRelationItem
  allPersons?: PersonItem[]
  tags?: TagItem[]
  onClose: () => void
  onSaved: (relation: PersonRelationItem, isEdit: boolean) => void
  onSwitchToEdit: (relation: PersonRelationItem) => void
  onPersonCreated?: (person: PersonItem) => void
}

export function PersonRelationModal({
  open,
  mode,
  personId,
  personName,
  personAvatarUrl,
  existingRelations,
  editingRelation,
  allPersons,
  tags = [],
  onClose,
  onSaved,
  onSwitchToEdit,
  onPersonCreated,
}: PersonRelationModalProps) {
  const { relations: copy } = personsCopy
  const {
    state,
    existingByOtherId,
    otherPersons,
    filteredCandidates,
    handleRetryLoadPersons,
    handleSave,
    handleOpenConflictEdit,
    setSearchQuery,
    selectPerson,
    backToPersonPicker,
    selectKindChip,
    setInverseForm,
    openCreatePerson,
    closeCreatePerson,
    handlePersonCreated,
  } = usePersonRelationModal({
    open,
    mode,
    personId,
    personName,
    existingRelations,
    editingRelation,
    allPersons,
    onSaved,
    onSwitchToEdit,
    onPersonCreated,
  })

  const title = mode === 'edit' ? copy.modalEditTitle : copy.modalAddTitle(personName)

  return (
    <>
      <Modal
        open={open}
        busy={state.saving}
        title={title}
        closeLabel={copy.modalClose}
        onClose={onClose}
        size="md"
      >
        {state.step === 'pick_person' ? (
          <PersonRelationPickStep
            personName={personName}
            loadingPersons={state.loadingPersons}
            personsError={state.personsError}
            searchQuery={state.searchQuery}
            otherPersonsCount={otherPersons.length}
            filteredCandidates={filteredCandidates}
            existingByOtherId={existingByOtherId}
            onRetryLoadPersons={() => void handleRetryLoadPersons()}
            onOpenCreatePerson={openCreatePerson}
            onSearchQueryChange={setSearchQuery}
            onSelectPerson={selectPerson}
            onSwitchToEdit={onSwitchToEdit}
          />
        ) : (
          <PersonRelationConfigureStep
            mode={mode}
            personId={personId}
            personName={personName}
            personAvatarUrl={personAvatarUrl}
            selectedPerson={state.selectedPerson}
            selectedKind={state.selectedKind}
            selectedForm={state.selectedForm}
            inverseForm={state.inverseForm}
            saving={state.saving}
            submitError={state.submitError}
            conflictRelationId={state.conflictRelationId}
            existingRelations={existingRelations}
            existingByOtherId={existingByOtherId}
            onBackToPersonPicker={backToPersonPicker}
            onSelectKindChip={selectKindChip}
            onSetInverseForm={setInverseForm}
            onOpenConflictEdit={handleOpenConflictEdit}
            onClose={onClose}
            onSave={() => void handleSave()}
          />
        )}
      </Modal>

      {state.createPersonOpen ? (
        <PersonFormModal
          open
          mode="create"
          variant="short"
          tags={tags}
          onClose={closeCreatePerson}
          onSaved={handlePersonCreated}
          onTagCreated={() => {}}
        />
      ) : null}
    </>
  )
}
