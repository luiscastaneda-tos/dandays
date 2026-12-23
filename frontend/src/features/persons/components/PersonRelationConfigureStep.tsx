'use client'

import { Avatar } from '@/components/atoms/Avatar'
import { avatarToneFor } from '@/components/atoms/avatar-tone'
import { Button } from '@/components/atoms/Button'
import { Chip } from '@/components/atoms/Chip'
import { AlertIcon, LockIcon } from '@/components/atoms/icons'
import { initialsOf } from '@/lib/initials'
import {
  getInverseRelationLabel,
  getRelationDefinition,
  getRelationLabel,
  getRelationPickerChips,
  PERSON_RELATION_GROUPS,
  type PersonRelationForm,
  type PersonRelationKind,
} from '@/lib/person-relations'
import { personsCopy } from '@/features/persons/copy'
import type { RelationTargetPerson } from '@/features/persons/hooks/personRelationModal.reducer'
import type { PersonRelationItem } from '@/features/persons/types'

const INVERSE_FORMS: readonly PersonRelationForm[] = ['f', 'm', 'n']

type PersonRelationConfigureStepProps = {
  mode: 'add' | 'edit'
  personId: string
  personName: string
  personAvatarUrl: string | null
  selectedPerson: RelationTargetPerson | null
  selectedKind: PersonRelationKind | null
  selectedForm: PersonRelationForm
  inverseForm: PersonRelationForm
  saving: boolean
  submitError: string | null
  conflictRelationId: string | null
  existingRelations: PersonRelationItem[]
  existingByOtherId: Map<string, PersonRelationItem>
  onBackToPersonPicker: () => void
  onSelectKindChip: (kind: PersonRelationKind, form: PersonRelationForm) => void
  onSetInverseForm: (inverseForm: PersonRelationForm) => void
  onOpenConflictEdit: () => void
  onClose: () => void
  onSave: () => void
}

export function PersonRelationConfigureStep({
  mode,
  personId,
  personName,
  personAvatarUrl,
  selectedPerson,
  selectedKind,
  selectedForm,
  inverseForm,
  saving,
  submitError,
  conflictRelationId,
  existingRelations,
  existingByOtherId,
  onBackToPersonPicker,
  onSelectKindChip,
  onSetInverseForm,
  onOpenConflictEdit,
  onClose,
  onSave,
}: PersonRelationConfigureStepProps) {
  const { relations: copy } = personsCopy
  const selectedKindDef = selectedKind !== null ? getRelationDefinition(selectedKind) : null
  const inverseKindDef =
    selectedKindDef !== null ? getRelationDefinition(selectedKindDef.inverse) : null
  const inverseFormsToRender: readonly PersonRelationForm[] =
    inverseKindDef?.singleForm === true ? ['n'] : INVERSE_FORMS
  const selectedLabel = selectedKind !== null ? getRelationLabel(selectedKind, selectedForm) : null

  return (
    <div className="flex flex-col gap-4">
      {selectedPerson !== null ? (
        <div className="flex items-center justify-between gap-3 rounded-2xl border border-line-soft bg-canvas/55 px-3.5 py-2.5">
          <div className="flex min-w-0 items-center gap-3">
            <Avatar
              src={selectedPerson.avatarUrl}
              alt={selectedPerson.nickname}
              initials={initialsOf(selectedPerson.nickname)}
              size="sm"
              tone={avatarToneFor(selectedPerson.personId)}
            />
            <div className="min-w-0">
              <p className="m-0 text-[11px] font-medium text-muted">{copy.modalStep2WhoLabel}</p>
              <p className="m-0 truncate text-sm font-semibold text-ink">
                {selectedPerson.nickname}
              </p>
            </div>
          </div>
          {mode === 'add' ? (
            <Button variant="ghost" size="sm" disabled={saving} onClick={onBackToPersonPicker}>
              {copy.modalStep2ChangePerson}
            </Button>
          ) : null}
        </div>
      ) : null}

      {selectedPerson !== null ? (
        <div
          role="radiogroup"
          aria-label={copy.modalStep2KindQuestion(selectedPerson.nickname, personName)}
          className="flex flex-col gap-3"
        >
          <p className="m-0 text-sm font-semibold text-ink">
            {copy.modalStep2KindQuestion(selectedPerson.nickname, personName)}
          </p>

          <div className="flex max-h-56 flex-col gap-3 overflow-y-auto pr-1">
            {PERSON_RELATION_GROUPS.map((group) => {
              const chips = getRelationPickerChips(group.key)
              return (
                <div key={group.key} className="flex flex-col gap-1.5">
                  <span className="text-xs font-semibold text-muted">{group.label}</span>
                  <div className="flex flex-wrap gap-1.5">
                    {chips.map((chip) => {
                      const isSelected = selectedKind === chip.kind && selectedForm === chip.form
                      return (
                        <Chip
                          key={`${chip.kind}-${chip.form}`}
                          role="radio"
                          aria-checked={isSelected}
                          size="sm"
                          selected={isSelected}
                          disabled={saving}
                          onClick={() => onSelectKindChip(chip.kind, chip.form)}
                        >
                          {chip.label}
                        </Chip>
                      )
                    })}
                  </div>
                </div>
              )
            })}
          </div>
        </div>
      ) : null}

      {selectedPerson !== null && selectedKind !== null && selectedLabel !== null ? (
        <div className="flex flex-col gap-3 rounded-2xl border border-primary/20 bg-primary-soft/55 p-3.5">
          <div className="flex items-center gap-2.5">
            <div className="flex -space-x-2">
              <Avatar
                src={selectedPerson.avatarUrl}
                alt={selectedPerson.nickname}
                initials={initialsOf(selectedPerson.nickname)}
                size="xs"
                tone={avatarToneFor(selectedPerson.personId)}
              />
              <Avatar
                src={personAvatarUrl}
                alt={personName}
                initials={initialsOf(personName)}
                size="xs"
                tone={avatarToneFor(personId)}
              />
            </div>
            <p className="m-0 text-sm font-semibold text-ink">
              {copy.modalPreviewSentence(selectedPerson.nickname, selectedLabel, personName)}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs text-ink-soft">
              {copy.modalPreviewInversePrefix(selectedPerson.nickname, personName)}
            </span>
            <div className="flex flex-wrap items-center gap-1.5">
              {inverseFormsToRender.map((candidateForm) => {
                const inverseLabel = getInverseRelationLabel(selectedKind, candidateForm)
                const isSelected = inverseForm === candidateForm
                return (
                  <Chip
                    key={candidateForm}
                    size="sm"
                    selected={isSelected}
                    aria-pressed={isSelected}
                    disabled={saving}
                    onClick={() => onSetInverseForm(candidateForm)}
                  >
                    {inverseLabel}
                  </Chip>
                )
              })}
            </div>
          </div>
        </div>
      ) : (
        <p className="m-0 rounded-2xl bg-canvas px-3.5 py-3 text-xs text-muted">
          {copy.modalPreviewSelectHint}
        </p>
      )}

      {conflictRelationId !== null && selectedPerson !== null ? (
        <div
          role="alert"
          className="flex flex-col gap-2 rounded-2xl bg-warning-soft px-4 py-3 text-sm text-warning"
        >
          <div className="flex items-start gap-2">
            <AlertIcon size={16} className="mt-0.5 flex-none" />
            <span className="font-medium">
              {copy.modalConflictBanner(personName, selectedPerson.nickname)}
            </span>
          </div>
          {existingRelations.some((r) => r.relationId === conflictRelationId) ||
          existingByOtherId.has(selectedPerson.personId) ? (
            <div>
              <Button variant="secondary" size="sm" onClick={onOpenConflictEdit}>
                {copy.modalConflictEditAction}
              </Button>
            </div>
          ) : null}
        </div>
      ) : null}

      {submitError !== null ? (
        <p role="alert" className="m-0 rounded-2xl bg-danger-soft px-4 py-2.5 text-sm text-danger">
          {submitError}
        </p>
      ) : null}

      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-divider-soft pt-4">
        <span className="inline-flex items-center gap-1.5 text-xs text-muted">
          <LockIcon size={13} />
          {copy.privacyNote}
        </span>
        <div className="flex items-center gap-2">
          <Button variant="secondary" size="sm" disabled={saving} onClick={onClose}>
            {copy.modalCancel}
          </Button>
          <Button
            size="sm"
            loading={saving}
            disabled={selectedPerson === null || selectedKind === null}
            onClick={onSave}
          >
            {copy.modalSave}
          </Button>
        </div>
      </div>
    </div>
  )
}
