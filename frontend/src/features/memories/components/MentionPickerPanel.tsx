'use client'

import { useEffect, useState } from 'react'
import { Avatar } from '@/components/atoms/Avatar'
import { avatarToneFor } from '@/components/atoms/avatar-tone'
import { Button } from '@/components/atoms/Button'
import { CheckIcon, PlusIcon } from '@/components/atoms/icons'
import { UnstyledButton } from '@/components/atoms/UnstyledButton'
import { SearchInput } from '@/components/molecules/SearchInput'
import { initialsOf } from '@/lib/initials'
import { searchMentionPersonsAction } from '@/features/memories/actions'
import { memoriesCopy } from '@/features/memories/copy'
import type { PersonChoice } from '@/features/memories/types'
import { usePersonQuickCreate } from '@/providers/PersonQuickCreateProvider'

type MentionPickerPanelProps = {
  selectedIds: ReadonlySet<string>
  onToggle: (person: PersonChoice) => void
  onCreated: (person: PersonChoice) => void
}

export function MentionPickerPanel({ selectedIds, onToggle, onCreated }: MentionPickerPanelProps) {
  const { composer } = memoriesCopy
  const { requestPersonCreation } = usePersonQuickCreate()
  const [query, setQuery] = useState('')
  const [results, setResults] = useState<PersonChoice[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let cancelled = false
    const timer = window.setTimeout(() => {
      setLoading(true)
      void searchMentionPersonsAction(query).then((res) => {
        if (cancelled) {
          return
        }
        setResults(res.ok ? res.data : [])
        setLoading(false)
      })
    }, 220)
    return () => {
      cancelled = true
      window.clearTimeout(timer)
    }
  }, [query])

  return (
    <div className="flex flex-col gap-2.5 rounded-2xl border border-line-soft bg-canvas/70 p-3">
      <SearchInput
        size="sm"
        value={query}
        placeholder={composer.personsSearchPlaceholder}
        onChange={(event) => setQuery(event.target.value)}
      />

      {loading ? (
        <p className="m-0 py-2 text-center text-xs text-muted">{composer.personsLoading}</p>
      ) : results.length === 0 ? (
        <p className="m-0 py-2 text-center text-xs text-muted">{composer.personsEmpty}</p>
      ) : (
        <div className="flex max-h-40 flex-col gap-1 overflow-y-auto pr-1">
          {results.map((person) => {
            const selected = selectedIds.has(person.id)
            return (
              <UnstyledButton
                key={person.id}
                aria-pressed={selected}
                onClick={() => onToggle(person)}
                className={`flex w-full items-center justify-between gap-2 rounded-xl px-2.5 py-1.5 text-left text-sm transition-colors ${
                  selected ? 'bg-primary-soft text-primary-strong' : 'text-ink hover:bg-surface'
                }`}
              >
                <span className="flex min-w-0 items-center gap-2">
                  <Avatar
                    src={person.avatarUrl}
                    alt={person.displayName}
                    initials={initialsOf(person.displayName)}
                    tone={avatarToneFor(person.id)}
                    size="xs"
                    className="size-7 text-[11px]"
                  />
                  <span className="truncate font-medium">{person.displayName}</span>
                </span>
                {selected ? <CheckIcon size={15} className="flex-none text-primary" /> : null}
              </UnstyledButton>
            )
          })}
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-divider-soft pt-2.5">
        <span className="text-xs text-muted">{composer.personsMissingHint}</span>
        <Button
          variant="secondary"
          size="sm"
          onClick={() => requestPersonCreation(onCreated)}
          className="min-h-0 px-3 py-1.5 text-xs"
        >
          <PlusIcon size={14} />
          {composer.personsCreate}
        </Button>
      </div>
    </div>
  )
}
