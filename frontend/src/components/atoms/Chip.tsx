import type { ComponentProps, ReactNode } from 'react'
import { CloseIcon } from '@/components/atoms/icons'

export type ChipVariant = 'default' | 'subtle' | 'dashed'
export type ChipSize = 'sm' | 'md'

const sizeStyles: Record<ChipSize, string> = {
  sm: 'px-3 py-1 text-xs',
  md: 'px-3.5 py-1.5 text-xs',
}

function chipToneClass(variant: ChipVariant, selected: boolean): string {
  if (selected) {
    return 'border-primary bg-primary font-semibold text-on-primary'
  }
  if (variant === 'dashed') {
    return 'border-dashed border-line bg-surface font-medium text-primary hover:border-primary hover:bg-primary-soft/50'
  }
  if (variant === 'subtle') {
    return 'border-transparent bg-transparent font-medium text-ink-soft hover:bg-surface-hover hover:text-ink'
  }
  return 'border-line-soft bg-surface font-medium text-ink-soft hover:border-line hover:text-ink'
}

export type ChipProps = ComponentProps<'button'> & {
  selected?: boolean
  variant?: ChipVariant
  size?: ChipSize
}

export function Chip({
  selected = false,
  variant = 'default',
  size = 'md',
  type = 'button',
  className = '',
  ...props
}: ChipProps) {
  return (
    <button
      type={type}
      className={`inline-flex cursor-pointer items-center gap-1.5 rounded-full border transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:cursor-not-allowed disabled:opacity-65 ${sizeStyles[size]} ${chipToneClass(variant, selected)} ${className}`.trim()}
      {...props}
    />
  )
}

type RemovableChipProps = {
  label: ReactNode
  icon?: ReactNode
  removeLabel: string
  onRemove: () => void
  className?: string
}

export function RemovableChip({
  label,
  icon,
  removeLabel,
  onRemove,
  className = '',
}: RemovableChipProps) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full bg-primary-soft px-3 py-1 text-xs font-medium text-primary-strong ${className}`.trim()}
    >
      {icon ?? null}
      <span className="max-w-[220px] truncate">{label}</span>
      <button
        type="button"
        aria-label={removeLabel}
        onClick={onRemove}
        className="ml-0.5 inline-flex cursor-pointer items-center justify-center rounded-full p-0.5 transition-colors hover:bg-primary/15 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-primary"
      >
        <CloseIcon size={12} />
      </button>
    </span>
  )
}
