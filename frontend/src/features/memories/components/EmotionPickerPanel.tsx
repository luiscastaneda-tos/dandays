'use client'

import { useState } from 'react'
import { Chip, RemovableChip } from '@/components/atoms/Chip'
import {
  EMOTION_FAMILIES,
  MEMORY_EMOTIONS_MAX_COUNT,
  getEmotionItem,
  type EmotionCatalogItem,
  type EmotionFamilyKey,
  type EmotionSlug,
} from '@/lib/emotions'
import { memoriesCopy } from '@/features/memories/copy'

type EmotionPickerPanelProps = {
  selectedEmotions: readonly EmotionSlug[]
  onToggle: (slug: EmotionSlug) => void
}

export function EmotionPickerPanel({ selectedEmotions, onToggle }: EmotionPickerPanelProps) {
  const { composer } = memoriesCopy
  const [activeFamily, setActiveFamily] = useState<EmotionFamilyKey>(
    EMOTION_FAMILIES[0]?.key ?? 'joy',
  )

  const selectedItems = selectedEmotions
    .map((slug) => getEmotionItem(slug))
    .filter((item): item is EmotionCatalogItem => item !== null)
  const atLimit = selectedEmotions.length >= MEMORY_EMOTIONS_MAX_COUNT
  const currentFamily =
    EMOTION_FAMILIES.find((family) => family.key === activeFamily) ?? EMOTION_FAMILIES[0]

  return (
    <div className="flex flex-col gap-2.5 rounded-2xl border border-line-soft bg-canvas/70 p-3">
      <div className="flex items-center justify-between gap-2">
        <p className="m-0 text-xs font-medium text-ink-soft">{composer.emotionHeading}</p>
        <span className="text-[11px] font-medium text-muted">
          {composer.emotionLimitHint(selectedEmotions.length, MEMORY_EMOTIONS_MAX_COUNT)}
        </span>
      </div>

      {selectedItems.length > 0 ? (
        <div
          role="list"
          aria-label={composer.emotionsSelectedListLabel(selectedItems.length)}
          className="flex flex-wrap items-center gap-1.5"
        >
          {selectedItems.map((item) => (
            <span key={item.slug} role="listitem" title={item.description}>
              <RemovableChip
                label={item.label}
                removeLabel={composer.removeChip(item.label)}
                onRemove={() => onToggle(item.slug)}
              />
            </span>
          ))}
        </div>
      ) : null}

      <div
        role="tablist"
        aria-label={composer.emotionFamiliesTabLabel}
        className="flex flex-wrap gap-1.5"
      >
        {EMOTION_FAMILIES.map((family) => {
          const isActive = family.key === activeFamily
          return (
            <Chip
              key={family.key}
              role="tab"
              size="sm"
              selected={isActive}
              aria-selected={isActive}
              onClick={() => setActiveFamily(family.key)}
            >
              <span aria-hidden="true">{family.emoji}</span>
              {family.label}
            </Chip>
          )
        })}
      </div>

      {currentFamily !== undefined ? (
        <div
          role="tabpanel"
          aria-label={currentFamily.label}
          className="flex flex-wrap gap-1.5 pt-0.5"
        >
          {currentFamily.items.map((item) => {
            const isSelected = selectedEmotions.includes(item.slug)
            return (
              <Chip
                key={item.slug}
                size="sm"
                selected={isSelected}
                disabled={atLimit && !isSelected}
                aria-pressed={isSelected}
                title={item.description}
                onClick={() => onToggle(item.slug)}
              >
                {item.label}
              </Chip>
            )
          })}
        </div>
      ) : null}
    </div>
  )
}
