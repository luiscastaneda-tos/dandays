'use client'

import { PlusIcon } from '@/components/atoms/icons'
import { UnstyledButton } from '@/components/atoms/UnstyledButton'
import { SearchInput } from '@/components/molecules/SearchInput'
import { TargetIdentity } from '@/features/memories/components/PrivacyTargetIdentity'
import { memoriesCopy } from '@/features/memories/copy'
import { useShareTargetSearch } from '@/features/memories/hooks/useShareTargetSearch'
import type { ShareCandidate } from '@/features/memories/types'

type PrivacyTargetPickerProps = {
  open: boolean
  ariaLabel: string
  excludedKeys: ReadonlySet<string>
  onSelect: (candidate: ShareCandidate) => void
}

export function PrivacyTargetPicker({
  open,
  ariaLabel,
  excludedKeys,
  onSelect,
}: PrivacyTargetPickerProps) {
  const { share } = memoriesCopy
  const { searchQuery, setSearchQuery, candidates } = useShareTargetSearch(open)

  const filteredCandidates = candidates.filter(
    (candidate) => !excludedKeys.has(`${candidate.type}:${candidate.id}`),
  )

  return (
    <div className="flex flex-col gap-2">
      <SearchInput
        size="sm"
        aria-label={ariaLabel}
        value={searchQuery}
        placeholder={share.searchPlaceholder}
        onChange={(event) => setSearchQuery(event.target.value)}
      />
      {searchQuery.trim() !== '' ? (
        <div className="flex max-h-40 flex-col gap-1 overflow-y-auto rounded-2xl border border-line-soft bg-surface p-2">
          {filteredCandidates.length === 0 ? (
            <p className="m-0 py-2 text-center text-xs text-muted">{share.searchEmpty}</p>
          ) : (
            filteredCandidates.map((candidate) => (
              <UnstyledButton
                key={`${candidate.type}:${candidate.id}`}
                onClick={() => {
                  onSelect(candidate)
                  setSearchQuery('')
                }}
                className="flex w-full items-center justify-between gap-2 rounded-xl px-2.5 py-2 text-left transition-colors hover:bg-canvas"
              >
                <TargetIdentity target={candidate} />
                <PlusIcon size={15} className="flex-none text-primary" />
              </UnstyledButton>
            ))
          )}
        </div>
      ) : null}
    </div>
  )
}
