'use client'

import { ConfirmDialog } from '@/components/molecules/ConfirmDialog'
import { PersonRelationModal } from '@/features/persons/components/PersonRelationModal'
import { personsCopy } from '@/features/persons/copy'
import type { UsePersonRelationsReturn } from '@/features/persons/hooks/usePersonRelations'
import type { PersonItem, TagItem } from '@/features/persons/types'

type PersonRelationsModalsProps = {
  personId: string
  personName: string
  personAvatarUrl: string | null
  allPersons?: PersonItem[]
  tags?: TagItem[]
  relations: UsePersonRelationsReturn
}

export function PersonRelationsModals({
  personId,
  personName,
  personAvatarUrl,
  allPersons,
  tags = [],
  relations,
}: PersonRelationsModalsProps) {
  const { relations: copy } = personsCopy
  const { modal, items, pending, closeModal, handleSaved, openEdit, handlePersonCreated } =
    relations

  return (
    <>
      {modal?.type === 'add' || modal?.type === 'edit' ? (
        <PersonRelationModal
          key={modal.type === 'edit' ? `edit-${modal.relation.relationId}` : `add-${personId}`}
          open
          mode={modal.type}
          personId={personId}
          personName={personName}
          personAvatarUrl={personAvatarUrl}
          existingRelations={items}
          editingRelation={modal.type === 'edit' ? modal.relation : undefined}
          allPersons={allPersons}
          tags={tags}
          onClose={closeModal}
          onSaved={handleSaved}
          onSwitchToEdit={openEdit}
          onPersonCreated={handlePersonCreated}
        />
      ) : null}

      {modal?.type === 'delete' ? (
        <ConfirmDialog
          open
          title={copy.confirmDeleteTitle(personName, modal.relation.other.nickname)}
          description={copy.confirmDeleteText}
          confirmLabel={copy.confirmDeleteAction}
          cancelLabel={copy.modalCancel}
          closeLabel={copy.modalClose}
          pending={pending}
          onConfirm={() => void relations.handleConfirmDelete()}
          onClose={closeModal}
        />
      ) : null}
    </>
  )
}
