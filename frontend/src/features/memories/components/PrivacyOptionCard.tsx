'use client'

import { useId, type ReactNode } from 'react'
import { LockIcon } from '@/components/atoms/icons'
import { Radio } from '@/components/atoms/Radio'

type PrivacyOptionCardProps = {
  name: string
  value: string
  selected: boolean
  disabled?: boolean
  icon: ReactNode
  title: string
  badge?: string
  description: string
  disabledReason?: string
  onSelect: () => void
  children?: ReactNode
}

export function PrivacyOptionCard({
  name,
  value,
  selected,
  disabled = false,
  icon,
  title,
  badge,
  description,
  disabledReason,
  onSelect,
  children,
}: PrivacyOptionCardProps) {
  const titleId = useId()
  const descId = useId()
  const cardClass = disabled
    ? 'border-line-soft bg-canvas/55 opacity-70'
    : selected
      ? 'border-primary bg-primary-soft/25'
      : 'border-line-soft bg-surface hover:border-line'

  return (
    <div className={`rounded-2xl border p-3.5 transition-colors ${cardClass}`}>
      <label
        className={`flex w-full items-start gap-3 text-left ${
          disabled ? 'cursor-not-allowed' : 'cursor-pointer'
        }`}
      >
        <Radio
          name={name}
          value={value}
          checked={selected}
          disabled={disabled}
          aria-checked={selected}
          aria-disabled={disabled ? 'true' : undefined}
          aria-labelledby={titleId}
          aria-describedby={descId}
          onChange={() => {
            if (!disabled) {
              onSelect()
            }
          }}
          className="mt-0.5"
        />
        <span
          className={`mt-0.5 flex-none ${selected && !disabled ? 'text-primary' : 'text-muted'}`}
        >
          {disabled ? <LockIcon size={16} /> : icon}
        </span>
        <span className="min-w-0 flex-1">
          <span className="flex flex-wrap items-center gap-2">
            <span id={titleId} className="text-sm font-semibold text-ink">
              {title}
            </span>
            {badge !== undefined ? (
              <span className="inline-flex items-center rounded-full bg-canvas px-2 py-0.5 text-[11px] font-medium text-muted">
                {badge}
              </span>
            ) : null}
          </span>
          <span id={descId} className="mt-0.5 block text-xs leading-relaxed text-ink-soft">
            {disabled && disabledReason !== undefined ? disabledReason : description}
          </span>
        </span>
      </label>

      {selected && !disabled && children !== undefined ? (
        <div className="mt-3 flex flex-col gap-2.5 border-t border-divider-soft pt-3">
          {children}
        </div>
      ) : null}
    </div>
  )
}
