import type { ComponentProps } from 'react'
import { SearchIcon } from '@/components/atoms/icons'

export type SearchInputSize = 'md' | 'sm'
export type SearchInputShape = 'field' | 'pill'

const sizeStyles: Record<SearchInputSize, string> = {
  md: 'h-11 pr-4 pl-10 text-sm',
  sm: 'h-10 pr-3.5 pl-9 text-sm',
}

const shapeStyles: Record<SearchInputShape, string> = {
  field: 'rounded-field border-line',
  pill: 'rounded-full border-line-soft',
}

export type SearchInputProps = Omit<ComponentProps<'input'>, 'type' | 'size'> & {
  size?: SearchInputSize
  shape?: SearchInputShape
  containerClassName?: string
}

export function SearchInput({
  size = 'md',
  shape = 'field',
  containerClassName = '',
  className = '',
  ...props
}: SearchInputProps) {
  return (
    <div className={`relative flex w-full items-center ${containerClassName}`.trim()}>
      <SearchIcon
        size={size === 'sm' ? 15 : 16}
        className={`pointer-events-none absolute text-muted ${size === 'sm' ? 'left-3' : 'left-3.5'}`}
      />
      <input
        type="search"
        className={`w-full border bg-surface text-ink placeholder:text-muted transition-colors focus-visible:border-primary focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-primary disabled:cursor-not-allowed disabled:bg-surface/80 disabled:text-muted ${sizeStyles[size]} ${shapeStyles[shape]} ${className}`.trim()}
        {...props}
      />
    </div>
  )
}
