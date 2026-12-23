'use client'

import { Avatar } from '@/components/atoms/Avatar'
import { avatarToneFor } from '@/components/atoms/avatar-tone'
import { Button } from '@/components/atoms/Button'
import { PlusIcon, UsersIcon } from '@/components/atoms/icons'
import { Spinner } from '@/components/atoms/Spinner'
import { UnstyledButton } from '@/components/atoms/UnstyledButton'
import { SearchInput } from '@/components/molecules/SearchInput'
import { initialsOf } from '@/lib/initials'
import { getRelationLabel } from '@/lib/person-relations'
import { personsCopy } from '@/features/persons/copy'
import type { RelationTargetPerson } from '@/features/persons/hooks/personRelationModal.reducer'
import type { PersonItem, PersonRelationItem } from '@/features/persons/types'

type PersonRelationPickStepProps = {
  personName: string
  loadingPersons: boolean
  personsError: string | null
  searchQuery: string
  otherPersonsCount: number
  filteredCandidates: PersonItem[]
  existingByOtherId: Map<string, PersonRelationItem>
  onRetryLoadPersons: () => void
  onOpenCreatePerson: () => void
  onSearchQueryChange: (query: string) => void
  onSelectPerson: (person: RelationTargetPerson) => void
  onSwitchToEdit: (relation: PersonRelationItem) => void
}

export function PersonRelationPickStep({
  personName,
  loadingPersons,
  personsError,
  searchQuery,
  otherPersonsCount,
  filteredCandidates,
  existingByOtherId,
  onRetryLoadPersons,
  onOpenCreatePerson,
  onSearchQueryChange,
  onSelectPerson,
  onSwitchToEdit,
}: PersonRelationPickStepProps) {
  const { relations: copy } = personsCopy

  return (
    <div className="flex flex-col gap-4">
      {loadingPersons ? (
        <p role="status" className="m-0 flex items-center gap-2 py-6 text-sm text-muted">
          <Spinner size={16} />
          {copy.modalLoadingPersons}
        </p>
      ) : personsError !== null ? (
        <div className="flex flex-col items-center gap-3 rounded-2xl border border-line-soft bg-canvas/50 px-5 py-8 text-center">
          <p role="alert" className="m-0 text-sm font-medium text-danger">
            {personsError}
          </p>
          <Button variant="secondary" size="sm" onClick={onRetryLoadPersons}>
            {copy.retry}
          </Button>
        </div>
      ) : otherPersonsCount === 0 ? (
        <div className="flex flex-col items-center gap-3 rounded-2xl border border-dashed border-line bg-canvas/40 px-5 py-8 text-center">
          <div className="flex size-11 items-center justify-center rounded-2xl bg-primary-soft text-primary">
            <UsersIcon size={20} />
          </div>
          <div className="flex max-w-xs flex-col gap-1">
            <p className="m-0 text-sm font-semibold text-ink">{copy.noOthersTitle(personName)}</p>
            <p className="m-0 text-xs text-muted">{copy.noOthersText(personName)}</p>
          </div>
          <Button size="sm" onClick={onOpenCreatePerson}>
            <PlusIcon size={15} />
            {copy.addPersonButton}
          </Button>
        </div>
      ) : (
        <>
          <p className="m-0 text-sm font-medium text-ink-soft">
            {copy.modalStep1Question(personName)}
          </p>

          <SearchInput
            size="md"
            aria-label={copy.modalSearchLabel}
            placeholder={copy.modalSearchPlaceholder}
            value={searchQuery}
            onChange={(event) => onSearchQueryChange(event.target.value)}
            onClear={() => onSearchQueryChange('')}
            clearLabel={copy.modalClearSearch}
          />

          {filteredCandidates.length === 0 ? (
            <p className="m-0 py-6 text-center text-sm text-muted">{copy.modalNoSearchResults}</p>
          ) : (
            <ul className="m-0 flex max-h-64 list-none flex-col gap-2 overflow-y-auto p-0">
              {filteredCandidates.map((candidate) => {
                const existing = existingByOtherId.get(candidate.id)
                if (existing !== undefined) {
                  const existingLabel = getRelationLabel(existing.kind, existing.form)
                  return (
                    <li
                      key={candidate.id}
                      className="flex items-center justify-between gap-3 rounded-2xl border border-line-soft bg-canvas/70 p-3 opacity-75"
                    >
                      <div className="flex min-w-0 items-center gap-3">
                        <Avatar
                          src={candidate.avatarUrl}
                          alt={candidate.displayName}
                          initials={initialsOf(candidate.displayName)}
                          size="sm"
                          tone={avatarToneFor(candidate.id)}
                        />
                        <div className="min-w-0">
                          <p className="m-0 truncate text-sm font-semibold text-ink">
                            {candidate.displayName}
                          </p>
                          <p className="m-0 truncate text-xs text-muted">
                            {copy.modalAlreadyRelated(existingLabel, personName)}
                          </p>
                        </div>
                      </div>
                      <Button
                        variant="secondary"
                        size="sm"
                        onClick={() => onSwitchToEdit(existing)}
                      >
                        {copy.modalEditExisting}
                      </Button>
                    </li>
                  )
                }

                const subtitleParts: string[] = []
                if (candidate.relationship !== null && candidate.relationship.trim() !== '') {
                  subtitleParts.push(candidate.relationship)
                }
                if (candidate.linkedUser !== null) {
                  subtitleParts.push(copy.hasAccountDot.replace(/^·\s*/, ''))
                }
                const subtitle = subtitleParts.join(' · ')

                return (
                  <li key={candidate.id}>
                    <UnstyledButton
                      onClick={() =>
                        onSelectPerson({
                          personId: candidate.id,
                          nickname: candidate.displayName,
                          avatarUrl: candidate.avatarUrl,
                          relationship: candidate.relationship,
                          hasAccount: candidate.linkedUser !== null,
                        })
                      }
                      className="flex w-full items-center gap-3 rounded-2xl border border-line-soft bg-surface p-3 text-left transition-colors hover:border-line hover:bg-surface-hover"
                    >
                      <Avatar
                        src={candidate.avatarUrl}
                        alt={candidate.displayName}
                        initials={initialsOf(candidate.displayName)}
                        size="sm"
                        tone={avatarToneFor(candidate.id)}
                      />
                      <div className="min-w-0 flex-1">
                        <p className="m-0 truncate text-sm font-semibold text-ink">
                          {candidate.displayName}
                        </p>
                        {subtitle !== '' ? (
                          <p className="m-0 truncate text-xs text-muted">{subtitle}</p>
                        ) : null}
                      </div>
                    </UnstyledButton>
                  </li>
                )
              })}
            </ul>
          )}

          <p className="m-0 border-t border-divider-soft pt-3 text-xs text-muted">
            {copy.modalStep1Footnote}
          </p>
        </>
      )}
    </div>
  )
}
