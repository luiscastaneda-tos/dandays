import type { ComponentProps } from 'react'
import { CloseIcon, SearchIcon } from '@/components/atoms/icons'
import { Spinner } from '@/components/atoms/Spinner'

export type SearchInputSize = 'md' | 'sm'
export type SearchInputShape = 'field' | 'pill'

const sizeStyles: Record<SearchInputSize, string> = {
  md: 'h-11 pl-10 text-sm',
  sm: 'h-10 pl-9 text-sm',
}

const shapeStyles: Record<SearchInputShape, string> = {
  field: 'rounded-field border-line',
  pill: 'rounded-full border-line-soft',
}

type ClearableProps =
  { onClear: () => void; clearLabel: string } | { onClear?: undefined; clearLabel?: undefined }

export type SearchInputProps = Omit<ComponentProps<'input'>, 'type' | 'size'> &
  ClearableProps & {
    size?: SearchInputSize
    shape?: SearchInputShape
    containerClassName?: string
    loading?: boolean
  }

export function SearchInput({
  size = 'md',
  shape = 'field',
  containerClassName = '',
  className = '',
  onClear,
  clearLabel,
  loading = false,
  value,
  ...props
}: SearchInputProps) {
  const hasValue = typeof value === 'string' && value.length > 0
  const showClear = onClear !== undefined && hasValue && !props.disabled
  const trailingPadding =
    showClear && loading
      ? 'pr-16'
      : showClear || loading
        ? 'pr-10'
        : size === 'sm'
          ? 'pr-3.5'
          : 'pr-4'

  return (
    <div className={`relative flex w-full items-center ${containerClassName}`.trim()}>
      <SearchIcon
        size={size === 'sm' ? 15 : 16}
        className={`pointer-events-none absolute text-muted ${size === 'sm' ? 'left-3' : 'left-3.5'}`}
      />
      <input
        type="search"
        value={value}
        className={`w-full border bg-surface text-ink placeholder:text-muted transition-colors focus-visible:border-primary focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-primary disabled:cursor-not-allowed disabled:bg-surface/80 disabled:text-muted [&::-webkit-search-cancel-button]:hidden ${sizeStyles[size]} ${trailingPadding} ${shapeStyles[shape]} ${className}`.trim()}
        {...props}
      />
      {loading || showClear ? (
        <div className="absolute right-2 flex items-center gap-1">
          {loading ? (
            <span className="inline-flex text-muted">
              <Spinner size={14} />
            </span>
          ) : null}
          {showClear ? (
            <button
              type="button"
              onClick={onClear}
              aria-label={clearLabel}
              className="inline-flex size-6 cursor-pointer items-center justify-center rounded-full text-muted transition-colors hover:bg-surface-hover hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-primary"
            >
              <CloseIcon size={14} />
            </button>
          ) : null}
        </div>
      ) : null}
    </div>
  )
}
