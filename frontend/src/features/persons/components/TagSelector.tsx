'use client'

import { useState } from 'react'
import { Chip, RemovableChip } from '@/components/atoms/Chip'
import { Input } from '@/components/atoms/Input'
import { FieldError } from '@/components/molecules/FieldError'
import { appCopy } from '@/lib/app-copy'
import { personsCopy } from '@/features/persons/copy'
import { TAG_NAME_MAX_LENGTH } from '@/features/persons/schemas'
import { createTagAction } from '@/features/persons/tag-actions'
import type { TagItem } from '@/features/persons/types'
import { useToast } from '@/providers/ToastProvider'

type TagSelectorProps = {
  id: string
  tags: TagItem[]
  selectedIds: string[]
  onSelectedChange: (ids: string[]) => void
  onTagCreated: (tag: TagItem) => void
}

export function TagSelector({
  id,
  tags,
  selectedIds,
  onSelectedChange,
  onTagCreated,
}: TagSelectorProps) {
  const toast = useToast()
  const [query, setQuery] = useState('')
  const [creating, setCreating] = useState(false)
  const [error, setError] = useState<string | undefined>(undefined)

  const normalized = query.trim().toLowerCase()
  const selectedSet = new Set(selectedIds)
  const selectedTags = tags.filter((tag) => selectedSet.has(tag.id))
  const availableTags = tags.filter(
    (tag) => !selectedSet.has(tag.id) && (normalized === '' || tag.name.includes(normalized)),
  )
  const exactExists = normalized !== '' && tags.some((tag) => tag.name === normalized)
  const canCreate = normalized !== '' && !exactExists
  const errorId = `${id}-error`

  function toggleTag(tagId: string) {
    if (selectedSet.has(tagId)) {
      onSelectedChange(selectedIds.filter((current) => current !== tagId))
    } else {
      onSelectedChange([...selectedIds, tagId])
    }
    setQuery('')
    setError(undefined)
  }

  async function handleCreate() {
    if (!canCreate || creating) {
      return
    }
    setCreating(true)
    setError(undefined)
    try {
      const result = await createTagAction(normalized)
      if (!result.ok) {
        const fieldMsg = result.error.fieldErrors?.name?.[0]
        if (fieldMsg !== undefined) {
          setError(fieldMsg)
        } else {
          toast.error(result.error.message)
        }
        return
      }
      onTagCreated(result.data)
      onSelectedChange([...selectedIds, result.data.id])
      setQuery('')
      toast.success(personsCopy.tagsModal.created)
    } catch {
      toast.error(appCopy.errors.unexpected)
    } finally {
      setCreating(false)
    }
  }

  return (
    <div className="flex flex-col gap-2">
      <label htmlFor={id} className="text-sm font-medium text-ink">
        {personsCopy.form.tags}
      </label>

      <div className="flex flex-wrap items-center gap-1.5 rounded-field border border-line bg-surface px-3 py-2 focus-within:border-primary focus-within:ring-3 focus-within:ring-primary/15">
        {selectedTags.map((tag) => (
          <RemovableChip
            key={tag.id}
            label={tag.name}
            removeLabel={personsCopy.form.removeTagAria(tag.name)}
            onRemove={() => toggleTag(tag.id)}
            className="bg-primary text-on-primary"
          />
        ))}
        <Input
          id={id}
          variant="plain"
          value={query}
          onChange={(event) => {
            setQuery(event.target.value)
            setError(undefined)
          }}
          onKeyDown={(event) => {
            if (event.key === 'Enter' && canCreate) {
              event.preventDefault()
              void handleCreate()
            }
          }}
          placeholder={personsCopy.form.tagInputPlaceholder}
          maxLength={TAG_NAME_MAX_LENGTH}
          aria-invalid={error === undefined ? undefined : true}
          aria-describedby={error === undefined ? undefined : errorId}
          className="min-w-[140px] flex-1 py-1 text-sm"
        />
      </div>

      {availableTags.length > 0 || canCreate ? (
        <div className="flex flex-wrap items-center gap-1.5">
          {availableTags.slice(0, 8).map((tag) => (
            <Chip key={tag.id} size="sm" onClick={() => toggleTag(tag.id)}>
              {tag.name}
            </Chip>
          ))}
          {canCreate ? (
            <Chip
              size="sm"
              variant="dashed"
              disabled={creating}
              onClick={() => void handleCreate()}
            >
              + {personsCopy.form.tagCreate(normalized)}
            </Chip>
          ) : null}
        </div>
      ) : null}

      <FieldError id={errorId} message={error} />
    </div>
  )
}
