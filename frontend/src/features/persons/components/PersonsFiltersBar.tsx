'use client'

import { Button } from '@/components/atoms/Button'
import { Chip } from '@/components/atoms/Chip'
import { SearchInput } from '@/components/molecules/SearchInput'
import { personsCopy } from '@/features/persons/copy'
import type {
  AccountFilter,
  PersonsFilters,
  PersonsListData,
  TagItem,
} from '@/features/persons/types'

type PersonsFiltersBarProps = {
  searchValue: string
  filters: PersonsFilters
  summary: PersonsListData['summary']
  tags: TagItem[]
  onSearchChange: (value: string) => void
  onAccountChange: (account: AccountFilter) => void
  onTagChange: (tagId: string) => void
  onManageTags: () => void
}

export function PersonsFiltersBar({
  searchValue,
  filters,
  summary,
  tags,
  onSearchChange,
  onAccountChange,
  onTagChange,
  onManageTags,
}: PersonsFiltersBarProps) {
  const { filters: filterCopy } = personsCopy
  const accountOptions: { value: AccountFilter; label: string; count: number }[] = [
    { value: 'all', label: filterCopy.all, count: summary.total },
    { value: 'linked', label: filterCopy.linked, count: summary.linked },
    { value: 'unlinked', label: filterCopy.unlinked, count: summary.unlinked },
  ]

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
        <SearchInput
          size="md"
          shape="pill"
          aria-label={filterCopy.searchLabel}
          placeholder={filterCopy.searchPlaceholder}
          value={searchValue}
          onChange={(event) => onSearchChange(event.target.value)}
          containerClassName="flex-1"
        />

        <div className="flex flex-wrap items-center gap-1.5">
          {accountOptions.map((option) => {
            const active = filters.account === option.value
            return (
              <Chip
                key={option.value}
                selected={active}
                aria-pressed={active}
                onClick={() => onAccountChange(option.value)}
              >
                {option.label} · {option.count}
              </Chip>
            )
          })}
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <span className="text-xs font-medium text-muted">{filterCopy.tagsLabel}</span>
        <Chip
          size="sm"
          selected={filters.tagId === ''}
          aria-pressed={filters.tagId === ''}
          onClick={() => onTagChange('')}
        >
          {filterCopy.allTags}
        </Chip>
        {tags.map((tag) => {
          const active = filters.tagId === tag.id
          return (
            <Chip
              key={tag.id}
              size="sm"
              selected={active}
              aria-pressed={active}
              onClick={() => onTagChange(active ? '' : tag.id)}
            >
              <span>{tag.name}</span>
              <span className={active ? 'text-on-primary/80' : 'text-muted'}>
                {tag.personCount}
              </span>
            </Chip>
          )
        })}
        <Button
          variant="ghost"
          size="sm"
          onClick={onManageTags}
          className="min-h-0 rounded-full px-2.5 py-1 text-xs"
        >
          {filterCopy.manageTags}
        </Button>
      </div>
    </div>
  )
}
