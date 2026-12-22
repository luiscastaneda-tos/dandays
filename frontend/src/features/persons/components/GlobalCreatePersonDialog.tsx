'use client'

import { useEffect, useState } from 'react'
import { PersonFormModal } from '@/features/persons/components/PersonFormModal'
import { sortTags } from '@/features/persons/schemas'
import { listTagsAction } from '@/features/persons/tag-actions'
import type { TagItem } from '@/features/persons/types'
import { usePersonQuickCreate } from '@/providers/PersonQuickCreateProvider'

export function GlobalCreatePersonDialog() {
  const { pending, closePersonCreation } = usePersonQuickCreate()
  const [tags, setTags] = useState<TagItem[]>([])
  const isOpen = pending !== null

  useEffect(() => {
    if (!isOpen) {
      return
    }
    let cancelled = false
    void listTagsAction().then((result) => {
      if (!cancelled && result.ok) {
        setTags(result.data)
      }
    })
    return () => {
      cancelled = true
    }
  }, [isOpen])

  if (pending === null) {
    return null
  }

  return (
    <PersonFormModal
      open
      mode="create"
      variant="short"
      tags={tags}
      onClose={closePersonCreation}
      onSaved={(person) => {
        pending.onCreated({
          id: person.id,
          displayName: person.displayName,
          avatarUrl: person.avatarUrl,
        })
      }}
      onTagCreated={(tag) => setTags((current) => sortTags([...current, tag]))}
    />
  )
}
